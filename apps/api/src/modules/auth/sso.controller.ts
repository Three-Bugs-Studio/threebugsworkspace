import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Post, Put, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Extra, TenantContext, UserRole } from '@threebugs/types';
import { env } from '../../core/env';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { RequiresExtra } from '../plans';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { setAuthCookies } from './auth-cookies';
import { Public, Roles } from './decorators';
import { SaveSsoDto } from './dto/sso.dto';
import { SsoService } from './sso.service';

@ApiTags('Auth & Security')
@Controller('auth/sso')
export class SsoController {
  private readonly logger = new Logger(SsoController.name);

  constructor(private readonly sso: SsoService) {}

  // Only owners: whoever chooses the identity provider can log in as anyone on the team.
  @Get()
  @Roles(UserRole.OWNER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Show the company login of the studio' })
  async getSso(@Tenant() tenant: TenantContext) {
    return this.sso.get(tenant.organizationId);
  }

  // Only the setup needs the plan. A login never checks it, so that no team is locked out.
  @Put()
  @RequiresExtra(Extra.COMPANY_LOGIN)
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set up the company login' })
  async saveSso(@Tenant() tenant: TenantContext, @Body() dto: SaveSsoDto) {
    await this.sso.save(tenant.organizationId, dto);
  }

  @Delete()
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove the company login' })
  async deleteSso(@Tenant() tenant: TenantContext) {
    await this.sso.delete(tenant.organizationId);
  }

  @Public()
  @Get(':organizationId')
  @ApiOperation({ summary: 'Send the browser to the identity provider of the studio' })
  async startSso(@Param('organizationId') organizationId: string, @Res() res: Response) {
    res.redirect(await this.sso.start(organizationId));
  }

  @Public()
  @SkipAudit()
  @Post(':organizationId/callback')
  @ApiOperation({ summary: 'Receive the signed answer of the identity provider' })
  async finishSso(
    @Param('organizationId') organizationId: string,
    @Body() body: Record<string, string>,
    @Res() res: Response,
  ) {
    try {
      setAuthCookies(res, await this.sso.finish(organizationId, String(body.SAMLResponse)));
    } catch (err: any) {
      // The person sees a page, not JSON. The reason is for whoever sets it up.
      this.logger.warn(`Company login of ${organizationId} failed: ${err.message}`);
      return res.redirect(HttpStatus.SEE_OTHER, `${env.FRONTEND_URL}/login?error=sso`);
    }
    res.redirect(HttpStatus.SEE_OTHER, `${env.FRONTEND_URL}/dashboard`);
  }
}
