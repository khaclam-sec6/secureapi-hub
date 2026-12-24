import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

export type AuditAction =
  | 'KEY_CREATED' | 'KEY_REVOKED' | 'KEY_ROTATED'
  | 'MEMBER_INVITED' | 'MEMBER_PROMOTED' | 'MEMBER_REMOVED'
  | 'CONFIG_CHANGED' | 'GATEWAY_REQUEST';

interface AuditJob {
  workspaceId: string;
  action: AuditAction;
  actorId?: string;
  metadata?: object;
  ipAddress?: string;
}

@Injectable()
export class AuditService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuditService.name);
  private queue: Queue<AuditJob>;
  private worker: Worker<AuditJob>;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    const connection = { url: process.env.REDIS_URL ?? 'redis://localhost:6379' };
    this.queue = new Queue<AuditJob>('audit-logs', { connection });
    this.worker = new Worker<AuditJob>(
      'audit-logs',
      async (job) => {
        await this.prisma.auditLog.create({ data: job.data as any });
      },
      { connection },
    );
    this.worker.on('failed', (job, err) =>
      this.logger.error(`Audit job ${job?.id} failed: ${err.message}`),
    );
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
  }

  /** Enqueue only: audit writes never block the request hot path. */
  log(workspaceId: string, action: AuditAction, actorId?: string, metadata?: object, ip?: string) {
    this.queue
      .add('audit', { workspaceId, action, actorId, metadata, ipAddress: ip })
      .catch((e) => this.logger.error(`Audit enqueue failed: ${e.message}`));
  }

  list(workspaceId: string, page = 1, limit = 20) {
    return this.prisma.auditLog.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
  }
}
