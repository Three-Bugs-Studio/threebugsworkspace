import {
  Controller,
  Post,
  Get,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { PrismaService } from '../../core/prisma/prisma.service';
import { DeleteStudioService } from './delete-studio.service';
import { InvitationService } from './invitation.service';
import { MembersService } from './members.service';
import { PoliciesService } from './policies.service';
import { CreateInvitationDto, AcceptInvitationDto, DeleteStudioDto, JoinOrganizationDto, SavePoliciesDto, UpdateMemberDto, UpdateSettingsDto } from './dto';
import { Tenant } from './decorators';
import { Roles, Public, CurrentUser, ThrottleAuth } from '../auth/decorators';
import { setAuthCookies } from '../auth/auth-cookies';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { UserRole, JwtPayload, TenantContext } from '@threebugs/types';

@ApiTags('Workspace & Multi-Tenancy')
@ApiBearerAuth()
@Controller('organizations')
export class WorkspaceController {
  constructor(
    private invitationService: InvitationService,
    private membersService: MembersService,
    private deleteStudioService: DeleteStudioService,
    private policiesService: PoliciesService,
    private prisma: PrismaService,
  ) {}

  @Patch('settings')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Change the name of the studio, and how dates, numbers and money look' })
  async updateSettings(@Tenant() tenant: TenantContext, @Body() dto: UpdateSettingsDto) {
    return this.prisma.organization.update({
      where: { id: tenant.organizationId },
      data: { ...dto },
      select: { name: true, locale: true, currency: true, timezone: true, weekStartsOn: true },
    });
  }

  @Get('policies')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Show the rules for the team' })
  async getPolicies(@Tenant() tenant: TenantContext) {
    return this.policiesService.get(tenant.organizationId);
  }

  @Put('policies')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Set how long a session lasts, who can join the team and whether it needs two-factor login' })
  async savePolicies(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Body() dto: SavePoliciesDto,
  ) {
    return this.policiesService.save(tenant.organizationId, userId, dto);
  }

  @Get('contents')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Count what would be deleted together with the studio' })
  async getContents(@Tenant() tenant: TenantContext) {
    return this.deleteStudioService.getContents(tenant.organizationId);
  }

  @ThrottleAuth()
  // The log of the studio is gone as well.
  @SkipAudit()
  @Delete()
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete the studio with everything in it, and cancel its subscription' })
  async deleteStudio(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Body() dto: DeleteStudioDto,
  ) {
    await this.deleteStudioService.delete(tenant.organizationId, userId, dto);
  }

  @Get('team')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @ApiOperation({ summary: 'List the names of everyone who is not a client' })
  async listTeam(@Tenant() tenant: TenantContext) {
    return this.membersService.listTeam(tenant.organizationId);
  }

  @Get('members')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List everyone in the organization' })
  async listMembers(@Tenant() tenant: TenantContext) {
    return this.membersService.listMembers(tenant.organizationId);
  }

  @Patch('members/:id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Change the role of a member and the projects a client may see' })
  async updateMember(
    @Tenant() tenant: TenantContext,
    @CurrentUser() actor: JwtPayload,
    @Param('id') memberId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    await this.membersService.updateMember(tenant.organizationId, actor, memberId, dto);
  }

  @Delete('members/:id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a member from the organization' })
  async removeMember(
    @Tenant() tenant: TenantContext,
    @CurrentUser() actor: JwtPayload,
    @Param('id') memberId: string,
  ) {
    await this.membersService.removeMember(tenant.organizationId, actor, memberId);
  }

  @Delete('members/:id/two-factor')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove two-factor login from somebody who lost their phone and codes' })
  async removeTwoFactor(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') actorId: string,
    @Param('id') memberId: string,
  ) {
    await this.membersService.removeTwoFactor(tenant.organizationId, actorId, memberId);
  }

  @Post('invitations')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Invite a new member to the organization' })
  async inviteMember(
    @Tenant() tenant: TenantContext,
    @CurrentUser() inviter: JwtPayload,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.invitationService.createInvitation(
      tenant.organizationId,
      inviter,
      dto,
    );
  }

  @Get('invitations')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List pending organization member invitations' })
  async listInvitations(@Tenant() tenant: TenantContext) {
    return this.invitationService.listInvitations(tenant.organizationId);
  }

  @Delete('invitations/:id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Revoke pending member invitation' })
  async revokeInvitation(
    @Tenant() tenant: TenantContext,
    @Param('id') invitationId: string,
  ) {
    return this.invitationService.revokeInvitation(tenant.organizationId, invitationId);
  }

  @Public()
  @Post('invitations/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Show who an invitation token is for' })
  async previewInvitation(@Body() dto: JoinOrganizationDto) {
    return this.invitationService.previewInvitation(dto.token);
  }

  @Public()
  @ThrottleAuth()
  @Post('invitations/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create an account from an invitation token' })
  async acceptInvitation(
    @Body() dto: AcceptInvitationDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.invitationService.acceptInvitation(dto);
    setAuthCookies(res, result);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('invitations/join')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Join an organization as the logged-in user the invitation was sent to' })
  async joinOrganization(
    @CurrentUser('sub') userId: string,
    @Body() dto: JoinOrganizationDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.invitationService.joinOrganization(userId, dto.token);
    setAuthCookies(res, result);
    return { accessToken: result.accessToken, user: result.user };
  }
}
