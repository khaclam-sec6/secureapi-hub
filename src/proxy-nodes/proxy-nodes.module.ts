import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { WorkspaceRoleGuard } from '../common/guards/workspace-role.guard';
import { ProxyNodesController } from './proxy-nodes.controller';
import { ProxyNodesService } from './proxy-nodes.service';

@Module({
  imports: [AuthModule],
  controllers: [ProxyNodesController],
  providers: [ProxyNodesService, WorkspaceRoleGuard],
})
export class ProxyNodesModule {}
