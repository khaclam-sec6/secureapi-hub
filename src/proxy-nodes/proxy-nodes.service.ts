import { Injectable, NotFoundException } from '@nestjs/common';
import { assertSafeTargetUrl } from '../common/ssrf';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProxyNodesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(workspaceId: string, name: string, targetUrl: string) {
    await assertSafeTargetUrl(targetUrl);
    return this.prisma.proxyNode.create({
      data: { workspaceId, name, targetUrl },
    });
  }

  list(workspaceId: string) {
    return this.prisma.proxyNode.findMany({ where: { workspaceId } });
  }

  async remove(workspaceId: string, nodeId: string) {
    const node = await this.prisma.proxyNode.findFirst({
      where: { id: nodeId, workspaceId },
    });
    if (!node) throw new NotFoundException('Proxy node not found');
    await this.prisma.proxyNode.delete({ where: { id: nodeId } });
    return { success: true };
  }

  async healthCheck(workspaceId: string, nodeId: string) {
    const node = await this.prisma.proxyNode.findFirst({
      where: { id: nodeId, workspaceId },
    });
    if (!node) throw new NotFoundException('Proxy node not found');
    const started = Date.now();
    let healthy = false;
    try {
      await assertSafeTargetUrl(node.targetUrl);
      const res = await fetch(node.targetUrl, {
        method: 'HEAD',
        signal: AbortSignal.timeout(5_000),
      });
      healthy = res.status < 500;
    } catch {
      healthy = false;
    }
    return this.prisma.proxyNode.update({
      where: { id: nodeId },
      data: { isHealthy: healthy, latencyMs: Date.now() - started },
    });
  }
}
