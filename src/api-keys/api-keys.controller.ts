import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { WorkspaceRole } from '@prisma/client';
import { IsArray, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { WorkspaceRoleGuard } from '../common/guards/workspace-role.guard';
import { ApiKeysService } from './api-keys.service';

class CreateApiKeyDto {
  @IsString() @MaxLength(100) name: string;
  @IsOptional() @IsArray() @IsString({ each: true }) scopes?: string[];
  @IsOptional() @IsInt() @Min(1) quotaPerDay?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) ipWhitelist?: string[];
}
class UpdateApiKeyDto {
  @IsOptional() @IsArray() @IsString({ each: true }) scopes?: string[];
  @IsOptional() @IsInt() @Min(1) quotaPerDay?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) ipWhitelist?: string[];
}

@ApiTags('api-keys')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:id/api-keys')
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Post()
  create(@Param('id') id: string, @Req() req: any, @Body() dto: CreateApiKeyDto) {
    return this.apiKeys.create(id, req.user.id, dto);
  }

  @Get()
  list(@Param('id') id: string) {
    return this.apiKeys.list(id);
  }

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Patch(':keyId')
  update(@Param('id') id: string, @Param('keyId') keyId: string, @Body() dto: UpdateApiKeyDto) {
    return this.apiKeys.update(id, keyId, dto);
  }

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Post(':keyId/rotate')
  rotate(@Param('id') id: string, @Param('keyId') keyId: string, @Req() req: any) {
    return this.apiKeys.rotate(id, keyId, req.user.id);
  }

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Delete(':keyId')
  revoke(@Param('id') id: string, @Param('keyId') keyId: string, @Req() req: any) {
    return this.apiKeys.revoke(id, keyId, req.user.id);
  }
}
