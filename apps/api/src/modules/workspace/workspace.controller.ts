import {
  Controller,
  Post,
  Get,
  Patch,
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
import { InvitationService } from './invitation.service';
import { MembersService } from './members.service';
import { CustomDomainService } from './custom-domain.service';
import { CreateInvitationDto, CreateDomainDto, AcceptInvitationDto, JoinOrganizationDto, UpdateMemberDto, UpdateSettingsDto } from './dto';
import { Tenant } from './decorators';
import { Roles, Public, CurrentUser, ThrottleAuth } from '../auth/decorators';
import { setAuthCookies } from '../auth/auth-cookies';
import { UserRole, JwtPayload, TenantContext } from '@threebugs/types';

@ApiTags('Workspace & Multi-Tenancy')
@ApiBearerAuth()
@Controller('organizations')
export class WorkspaceController {
  constructor(
    private invitationService: InvitationService,
    private membersService: MembersService,
    private customDomainService: CustomDomainService,
    private prisma: PrismaService,
  ) {}

  @Patch('settings')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Change how dates, numbers and money look for the organization' })
  async updateSettings(@Tenant() tenant: TenantContext, @Body() dto: UpdateSettingsDto) {
    return this.prisma.organization.update({
      where: { id: tenant.organizationId },
      data: { ...dto },
      select: { locale: true, currency: true, timezone: true, weekStartsOn: true },
    });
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

  @Post('domains')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Bind a new custom domain to organization' })
  async createDomain(
    @Tenant() tenant: TenantContext,
    @Body() dto: CreateDomainDto,
  ) {
    return this.customDomainService.createDomain(tenant.organizationId, dto);
  }

  @Get('domains')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List bound custom domains' })
  async listDomains(@Tenant() tenant: TenantContext) {
    return this.customDomainService.listDomains(tenant.organizationId);
  }

  @Post('domains/:id/verify')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Trigger DNS verification check for custom domain' })
  async verifyDomain(
    @Tenant() tenant: TenantContext,
    @Param('id') domainId: string,
  ) {
    return this.customDomainService.verifyDomain(tenant.organizationId, domainId);
  }

  @Delete('domains/:id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete custom domain binding' })
  async deleteDomain(
    @Tenant() tenant: TenantContext,
    @Param('id') domainId: string,
  ) {
    await this.customDomainService.deleteDomain(tenant.organizationId, domainId);
  }
}
