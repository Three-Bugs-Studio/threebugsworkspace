import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Res,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { InvitationService } from './invitation.service';
import { CustomDomainService } from './custom-domain.service';
import { CreateInvitationDto, CreateDomainDto, AcceptInvitationDto } from './dto';
import { Tenant } from './decorators';
import { Roles, Public, CurrentUser } from '../auth/decorators';
import { UserRole, TenantContext } from '@threebugs/types';

@ApiTags('Workspace & Multi-Tenancy')
@ApiBearerAuth()
@Controller('organizations')
export class WorkspaceController {
  constructor(
    private invitationService: InvitationService,
    private customDomainService: CustomDomainService,
  ) {}

  @Post('invitations')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Invite a new member to the organization' })
  async inviteMember(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') invitedById: string,
    @Body() dto: CreateInvitationDto,
  ) {
    this.ensureOrgId(tenant);
    return this.invitationService.createInvitation(
      tenant.organizationId,
      invitedById,
      dto,
    );
  }

  @Get('invitations')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List pending organization member invitations' })
  async listInvitations(@Tenant() tenant: TenantContext) {
    this.ensureOrgId(tenant);
    return this.invitationService.listInvitations(tenant.organizationId);
  }

  @Delete('invitations/:id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Revoke pending member invitation' })
  async revokeInvitation(
    @Tenant() tenant: TenantContext,
    @Param('id') invitationId: string,
  ) {
    this.ensureOrgId(tenant);
    return this.invitationService.revokeInvitation(tenant.organizationId, invitationId);
  }

  @Public()
  @Post('invitations/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept invitation token to join organization' })
  async acceptInvitation(
    @Body() dto: AcceptInvitationDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.invitationService.acceptInvitation(dto);
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('access_token', result.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });
    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('domains')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Bind a new custom domain to organization' })
  async createDomain(
    @Tenant() tenant: TenantContext,
    @Body() dto: CreateDomainDto,
  ) {
    this.ensureOrgId(tenant);
    return this.customDomainService.createDomain(tenant.organizationId, dto);
  }

  @Get('domains')
  @ApiOperation({ summary: 'List bound custom domains' })
  async listDomains(@Tenant() tenant: TenantContext) {
    this.ensureOrgId(tenant);
    return this.customDomainService.listDomains(tenant.organizationId);
  }

  @Post('domains/:id/verify')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Trigger DNS verification check for custom domain' })
  async verifyDomain(
    @Tenant() tenant: TenantContext,
    @Param('id') domainId: string,
  ) {
    this.ensureOrgId(tenant);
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
    this.ensureOrgId(tenant);
    await this.customDomainService.deleteDomain(tenant.organizationId, domainId);
  }

  private ensureOrgId(tenant: TenantContext) {
    if (!tenant || !tenant.organizationId) {
      throw new BadRequestException('Organization context missing. Provide X-Organization-Id header.');
    }
  }
}
