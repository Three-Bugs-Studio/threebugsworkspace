import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, HttpStatus, Logger, Param, Post, Put, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { randomBytes } from 'crypto';
import { CookieOptions, Request, Response } from 'express';
import { Extra, TenantContext, UserRole } from '@threebugs/types';
import { env } from '../../core/env';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { RequiresExtra } from '../plans';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { setAuthCookies } from './auth-cookies';
import { Public, Roles } from './decorators';
import { SaveSsoDto } from './dto/sso.dto';
import { SsoService } from './sso.service';

const STATE_COOKIE = 'sso_state';
const isProduction = env.NODE_ENV === 'production';
const stateCookie: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  // The answer comes from another website, and browsers send only "none" cookies along with that.
  sameSite: isProduction ? 'none' : 'lax',
  path: '/api/v1/auth/sso',
};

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
    const state = randomBytes(24).toString('hex');
    const address = await this.sso.start(organizationId, state);
    res.cookie(STATE_COOKIE, state, { ...stateCookie, maxAge: 60 * 60 * 1000 });
    res.redirect(address);
  }

  @Public()
  @SkipAudit()
  @Post(':organizationId/callback')
  @ApiOperation({ summary: 'Receive the signed answer of the identity provider' })
  async finishSso(
    @Param('organizationId') organizationId: string,
    @Body() body: Record<string, string>,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const state = req.cookies?.[STATE_COOKIE];
    res.clearCookie(STATE_COOKIE, stateCookie);
    try {
      // Without this, a stranger could log a visitor in to the account of the stranger.
      if (!state || state !== body.RelayState) {
        throw new ForbiddenException('The login was started in another browser');
      }
      setAuthCookies(res, await this.sso.finish(organizationId, String(body.SAMLResponse), req));
    } catch (err: any) {
      // The person sees a page, not JSON. The reason is for whoever sets it up.
      this.logger.warn(`Company login of ${organizationId} failed: ${err.message}`);
      return res.redirect(HttpStatus.SEE_OTHER, `${env.FRONTEND_URL}/login?error=sso`);
    }
    res.redirect(HttpStatus.SEE_OTHER, `${env.FRONTEND_URL}/dashboard`);
  }
}
