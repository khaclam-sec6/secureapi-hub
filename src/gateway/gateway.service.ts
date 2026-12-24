import {
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import Redis from 'ioredis';
import {
  API_KEY_CACHE_PREFIX,
  API_KEY_CACHE_TTL,
  ApiKeysService,
} from '../api-keys/api-keys.service';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS_CLIENT } from '../redis/redis.module';

const RATE_LIMIT_PER_MINUTE = 60;

// Sliding window: sorted set of request timestamps, pruned atomically.
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
local count = redis.call('ZCARD', key)
if count >= limit then
  return {0, count}
end
redis.call('ZADD', key, now, now .. ':' .. math.random(1000000))
redis.call('PEXPIRE', key, window)
return {1, count + 1}
`;

export interface VerifiedKey {
  id: string;
  workspaceId: string;
  scopes: string[];
  quotaPerDay: number | null;
  ipWhitelist: string[];
}

@Injectable()
export class GatewayService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async verifyKey(plaintext: string, clientIp: string): Promise<VerifiedKey> {
    if (!plaintext?.startsWith('sk_live_')) {
      throw new UnauthorizedException('Invalid API key');
    }
    const keyHash = ApiKeysService.hashKey(plaintext);
    const cacheKey = API_KEY_CACHE_PREFIX + keyHash;

    let verified: VerifiedKey;
    const cached = await this.redis.get(cacheKey);
    if (cached === 'INVALID') {
      throw new UnauthorizedException('Invalid API key');
    }
    if (cached) {
      verified = JSON.parse(cached);
    } else {
      const row = await this.prisma.apiKey.findUnique({ where: { keyHash } });
      if (!row || row.revokedAt || (row.expiresAt && row.expiresAt < new Date())) {
        // Negative cache: stop fake keys from hammering PostgreSQL.
        await this.redis.set(cacheKey, 'INVALID', 'EX', 30);
        throw new UnauthorizedException('Invalid API key');
      }
      verified = {
        id: row.id,
        workspaceId: row.workspaceId,
        scopes: row.scopes,
        quotaPerDay: row.quotaPerDay,
        ipWhitelist: row.ipWhitelist,
      };
      await this.redis.set(cacheKey, JSON.stringify(verified), 'EX', API_KEY_CACHE_TTL);
      this.prisma.apiKey
        .update({ where: { id: row.id }, data: { lastUsedAt: new Date() } })
        .catch(() => undefined);
    }

    if (verified.ipWhitelist.length && !verified.ipWhitelist.includes(clientIp)) {
      throw new ForbiddenException('IP not whitelisted for this key');
    }
    return verified;
  }

  async checkRateLimit(keyId: string) {
    const [allowed, count] = (await this.redis.eval(
      SLIDING_WINDOW_LUA,
      1,
      `ratelimit:key:${keyId}`,
      Date.now(),
      60_000,
      RATE_LIMIT_PER_MINUTE,
    )) as [number, number];
    if (!allowed) {
      throw new HttpException('Rate limit exceeded', 429);
    }
    return { limit: RATE_LIMIT_PER_MINUTE, remaining: RATE_LIMIT_PER_MINUTE - count };
  }

  async checkDailyQuota(key: VerifiedKey) {
    if (!key.quotaPerDay) return;
    const day = new Date().toISOString().slice(0, 10);
    const counterKey = `quota:key:${key.id}:${day}`;
    const count = await this.redis.incr(counterKey);
    if (count === 1) await this.redis.expire(counterKey, 86_400);
    if (count > key.quotaPerDay) {
      throw new HttpException('Daily quota exceeded', 429);
    }
  }

  recordUsage(workspaceId: string, apiKeyId: string, statusCode: number, latencyMs: number) {
    this.prisma.usageMetric
      .create({ data: { workspaceId, apiKeyId, statusCode, latencyMs } })
      .catch(() => undefined);
  }

  async pickProxyNode(workspaceId: string) {
    const nodes = await this.prisma.proxyNode.findMany({
      where: { workspaceId, isHealthy: true },
      orderBy: { latencyMs: 'asc' },
    });
    return nodes[0] ?? null;
  }
}
