import {
  Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { WorkspaceRole } from '@prisma/client';
import { IsEmail, IsEnum, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { WorkspaceRoleGuard } from '../common/guards/workspace-role.guard';
import { WorkspacesService } from './workspaces.service';

class CreateWorkspaceDto {
  @IsString() @MaxLength(100) name: string;
}
class InviteMemberDto {
  @IsEmail() email: string;
  @IsEnum(WorkspaceRole) role: WorkspaceRole;
}
class ChangeRoleDto {
  @IsEnum(WorkspaceRole) role: WorkspaceRole;
}

@ApiTags('workspaces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Post()
  create(@Req() req: any, @Body() dto: CreateWorkspaceDto) {
    return this.workspaces.create(req.user.id, dto.name);
  }

  @Get()
  listMine(@Req() req: any) {
    return this.workspaces.listMine(req.user.id);
  }

  @UseGuards(WorkspaceRoleGuard)
  @Get(':id')
  getById(@Param('id') id: string) {
    return this.workspaces.getById(id);
  }

  @UseGuards(WorkspaceRoleGuard)
  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Patch(':id')
  rename(@Param('id') id: string, @Body() dto: CreateWorkspaceDto) {
    return this.workspaces.rename(id, dto.name);
  }

  @UseGuards(WorkspaceRoleGuard)
  @Roles(WorkspaceRole.OWNER)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.workspaces.remove(id);
  }

  @UseGuards(WorkspaceRoleGuard)
  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Post(':id/members')
  invite(@Param('id') id: string, @Body() dto: InviteMemberDto) {
    return this.workspaces.invite(id, dto.email, dto.role);
  }

  @UseGuards(WorkspaceRoleGuard)
  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Patch(':id/members/:userId')
  changeRole(@Param('id') id: string, @Param('userId') userId: string, @Body() dto: ChangeRoleDto) {
    return this.workspaces.changeRole(id, userId, dto.role);
  }

  @UseGuards(WorkspaceRoleGuard)
  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Delete(':id/members/:userId')
  removeMember(@Param('id') id: string, @Param('userId') userId: string) {
    return this.workspaces.removeMember(id, userId);
  }
}
