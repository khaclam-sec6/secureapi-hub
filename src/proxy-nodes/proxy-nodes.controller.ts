import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { WorkspaceRole } from '@prisma/client';
import { IsString, IsUrl, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { WorkspaceRoleGuard } from '../common/guards/workspace-role.guard';
import { ProxyNodesService } from './proxy-nodes.service';

class CreateProxyNodeDto {
  @IsString() @MaxLength(100) name: string;
  @IsUrl({ require_protocol: true }) targetUrl: string;
}

@ApiTags('proxy-nodes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:id/proxy-nodes')
export class ProxyNodesController {
  constructor(private readonly nodes: ProxyNodesService) {}

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Post()
  create(@Param('id') id: string, @Body() dto: CreateProxyNodeDto) {
    return this.nodes.create(id, dto.name, dto.targetUrl);
  }

  @Get()
  list(@Param('id') id: string) {
    return this.nodes.list(id);
  }

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Post(':nodeId/health-check')
  healthCheck(@Param('id') id: string, @Param('nodeId') nodeId: string) {
    return this.nodes.healthCheck(id, nodeId);
  }

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Delete(':nodeId')
  remove(@Param('id') id: string, @Param('nodeId') nodeId: string) {
    return this.nodes.remove(id, nodeId);
  }
}
