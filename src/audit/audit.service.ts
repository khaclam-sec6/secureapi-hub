import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type AuditAction =
  | 'KEY_CREATED' | 'KEY_REVOKED' | 'KEY_ROTATED'
  | 'MEMBER_INVITED' | 'MEMBER_PROMOTED' | 'MEMBER_REMOVED'
  | 'CONFIG_CHANGED' | 'GATEWAY_REQUEST';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  constructor(private readonly prisma: PrismaService) {}

  /** Fire-and-forget: audit must never break the main flow. */
  log(workspaceId: string, action: AuditAction, actorId?: string, metadata?: object, ip?: string) {
    this.prisma.auditLog
      .create({ data: { workspaceId, action, actorId, metadata: metadata as any, ipAddress: ip } })
      .catch((e) => this.logger.error(`Audit write failed: ${e.message}`));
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
