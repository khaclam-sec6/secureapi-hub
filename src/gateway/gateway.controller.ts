import {
  All, Controller, Headers, HttpException, Param, Req, Res,
} from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { GatewayService } from './gateway.service';
import { assertSafeTargetUrl } from '../common/ssrf';

@ApiTags('gateway')
@Controller('gateway')
export class GatewayController {
  constructor(private readonly gateway: GatewayService) {}

  @ApiHeader({ name: 'X-API-Key', required: true })
  @All(':workspaceSlug/*path')
  async forward(
    @Param('workspaceSlug') _slug: string,
    @Param('path') path: string,
    @Headers('x-api-key') apiKey: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const started = Date.now();
    const clientIp = (req.ip ?? '').replace('::ffff:', '');
    const key = await this.gateway.verifyKey(apiKey, clientIp);
    const rate = await this.gateway.checkRateLimit(key.id);
    await this.gateway.checkDailyQuota(key);

    res.setHeader('X-RateLimit-Limit', rate.limit);
    res.setHeader('X-RateLimit-Remaining', rate.remaining);

    const node = await this.gateway.pickProxyNode(key.workspaceId);
    const targetPath = Array.isArray(path) ? path.join('/') : (path ?? '');

    if (!node) {
      const latency = Date.now() - started;
      this.gateway.recordUsage(key.workspaceId, key.id, 502, latency);
      throw new HttpException('No healthy proxy node configured', 502);
    }

    try {
      await assertSafeTargetUrl(node.targetUrl);
      const upstream = await fetch(`${node.targetUrl.replace(/\/$/, '')}/${targetPath}`, {
        method: req.method,
        headers: { 'content-type': req.headers['content-type'] ?? 'application/json' },
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body ?? {}),
        signal: AbortSignal.timeout(10_000),
      });
      const body = await upstream.text();
      this.gateway.recordUsage(key.workspaceId, key.id, upstream.status, Date.now() - started);
      res.status(upstream.status).send(body);
    } catch {
      this.gateway.recordUsage(key.workspaceId, key.id, 502, Date.now() - started);
      throw new HttpException('Upstream request failed', 502);
    }
  }
}
