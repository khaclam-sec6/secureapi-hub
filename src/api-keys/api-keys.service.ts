import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import Redis from 'ioredis';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { REDIS_CLIENT } from '../redis/redis.module';

export const API_KEY_CACHE_PREFIX = 'apikey:';
export const API_KEY_CACHE_TTL = 60;

@Injectable()
export class ApiKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  static hashKey(key: string) {
    return createHash('sha256').update(key).digest('hex');
  }

  private generateKey() {
    return `sk_live_${randomBytes(32).toString('base64url')}`;
  }

  async create(workspaceId: string, actorId: string, dto: {
    name: string; scopes?: string[]; quotaPerDay?: number; ipWhitelist?: string[];
  }) {
    const plaintext = this.generateKey();
    const apiKey = await this.prisma.apiKey.create({
      data: {
        workspaceId,
        name: dto.name,
        prefix: plaintext.slice(0, 16),
        keyHash: ApiKeysService.hashKey(plaintext),
        scopes: dto.scopes ?? [],
        quotaPerDay: dto.quotaPerDay,
        ipWhitelist: dto.ipWhitelist ?? [],
      },
    });
    this.audit.log(workspaceId, 'KEY_CREATED', actorId, { keyId: apiKey.id, name: dto.name });
    // Plaintext is returned exactly once and never stored.
    return { ...this.toPublic(apiKey), key: plaintext };
  }

  async list(workspaceId: string) {
    const keys = await this.prisma.apiKey.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });
    return keys.map((k) => this.toPublic(k));
  }

  async update(workspaceId: string, keyId: string, dto: {
    quotaPerDay?: number; ipWhitelist?: string[]; scopes?: string[];
  }) {
    const key = await this.getOwned(workspaceId, keyId);
    const updated = await this.prisma.apiKey.update({ where: { id: key.id }, data: dto });
    await this.redis.del(API_KEY_CACHE_PREFIX + key.keyHash);
    return this.toPublic(updated);
  }

  async rotate(workspaceId: string, keyId: string, actorId: string) {
    const key = await this.getOwned(workspaceId, keyId);
    const plaintext = this.generateKey();
    const updated = await this.prisma.apiKey.update({
      where: { id: key.id },
      data: {
        prefix: plaintext.slice(0, 16),
        keyHash: ApiKeysService.hashKey(plaintext),
        revokedAt: null,
      },
    });
    await this.redis.del(API_KEY_CACHE_PREFIX + key.keyHash);
    this.audit.log(workspaceId, 'KEY_ROTATED', actorId, { keyId });
    return { ...this.toPublic(updated), key: plaintext };
  }

  async revoke(workspaceId: string, keyId: string, actorId: string) {
    const key = await this.getOwned(workspaceId, keyId);
    await this.prisma.apiKey.update({
      where: { id: key.id },
      data: { revokedAt: new Date() },
    });
    // Immediate cache invalidation: a revoked key must stop working now.
    await this.redis.del(API_KEY_CACHE_PREFIX + key.keyHash);
    this.audit.log(workspaceId, 'KEY_REVOKED', actorId, { keyId });
    return { success: true };
  }

  private async getOwned(workspaceId: string, keyId: string) {
    const key = await this.prisma.apiKey.findFirst({ where: { id: keyId, workspaceId } });
    if (!key) throw new NotFoundException('API key not found');
    return key;
  }

  private toPublic(key: any) {
    const { keyHash, ...rest } = key;
    return rest;
  }
}
