import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Response, Request } from 'express';
import { env } from '../../core/env';
import { AccountService } from './account.service';
import { AuthService } from './auth.service';
import { DeleteAccountService } from './delete-account.service';
import { clearAuthCookies, setAuthCookies, setLoginStep } from './auth-cookies';
import {
  RegisterDto,
  LoginDto,
  RefreshTokenDto,
  AccountTokenDto,
  ChangeEmailDto,
  ConfirmPersonDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto';
import { AllowWithoutTwoFactor, Public, CurrentUser, ThrottleAuth } from './decorators';
import { AuthTokenResult, JwtPayload, LoginResult } from './types';
import { SkipAudit } from '../audit';

@ApiTags('Auth & Security')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private accountService: AccountService,
    private deleteAccountService: DeleteAccountService,
  ) {}

  @Public()
  @ThrottleAuth()
  @Post('register')
  @ApiOperation({ summary: 'Register new user and default workspace' })
  @ApiResponse({ status: 201, description: 'User successfully created' })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthTokenResult, 'refreshToken'>> {
    const result = await this.authService.register(dto);
    setAuthCookies(res, result);
    return { accessToken: result.accessToken, user: result.user };
  }

  // The service writes the entry, together with the ones of the other ways to log in.
  @SkipAudit()
  @Public()
  @ThrottleAuth()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user credentials' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthTokenResult, 'refreshToken'> | { twoFactorRequired: true }> {
    const result = await this.authService.login(dto, req);
    if ('step' in result) {
      setLoginStep(res, result.step);
      return { twoFactorRequired: true };
    }
    setAuthCookies(res, result);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @SkipAudit()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using HttpOnly refresh cookie' })
  async refresh(
    @Req() req: Request,
    @Body() dto: RefreshTokenDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthTokenResult, 'refreshToken'>> {
    const refreshToken = req.cookies?.['refresh_token'] || dto.refreshToken;
    if (!refreshToken) {
      throw new UnauthorizedException('Your session has ended. Log in again.');
    }
    const result = await this.authService.refreshToken(refreshToken);
    setAuthCookies(res, result);
    return { accessToken: result.accessToken, user: result.user };
  }

  @AllowWithoutTwoFactor()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'End this session and clear authentication cookies' })
  async logout(
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    const refreshToken = req.cookies?.['refresh_token'];
    if (refreshToken) {
      await this.authService.logout(userId, refreshToken);
    }
    clearAuthCookies(res);
    return { message: 'Logged out successfully' };
  }

  @AllowWithoutTwoFactor()
  @Post('logout-everywhere')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'End every session of the account, this one included' })
  async logoutEverywhere(@CurrentUser('sub') userId: string, @Res({ passthrough: true }) res: Response) {
    await this.accountService.endSessions(userId);
    clearAuthCookies(res);
  }

  @AllowWithoutTwoFactor()
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Fetch authenticated user profile' })
  async getMe(@CurrentUser() { sub, needsTwoFactor }: JwtPayload) {
    return { ...(await this.accountService.getProfile(sub)), needsTwoFactor: Boolean(needsTwoFactor) };
  }

  @Patch('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change your own name, picture, time zone and notifications' })
  async updateProfile(@CurrentUser('sub') userId: string, @Body() dto: UpdateProfileDto) {
    return this.accountService.updateProfile(userId, dto);
  }

  // Says nothing that a studio needs to look up later.
  @SkipAudit()
  @Post('me/guide-done')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Do not open the guide for new people again' })
  async finishGuide(@CurrentUser('sub') userId: string) {
    await this.accountService.finishGuide(userId);
  }

  @ThrottleAuth()
  // An entry would save the address that was just erased.
  @SkipAudit()
  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete your own account for good' })
  async deleteAccount(
    @CurrentUser('sub') userId: string,
    @Body() dto: ConfirmPersonDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.deleteAccountService.delete(userId, dto);
    clearAuthCookies(res);
  }

  @Post('me/studio')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Start an own studio, for people who are in none' })
  async startStudio(
    @CurrentUser('sub') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthTokenResult, 'refreshToken'>> {
    const result = await this.authService.startStudio(userId);
    setAuthCookies(res, result);
    return { accessToken: result.accessToken, user: result.user };
  }

  @ThrottleAuth()
  @Post('me/email')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send a confirmation link to a new email address' })
  async requestEmailChange(@CurrentUser('sub') userId: string, @Body() dto: ChangeEmailDto) {
    await this.accountService.requestEmailChange(userId, dto);
  }

  @Public()
  @ThrottleAuth()
  @Post('confirm-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change the email address with the token from the confirmation link' })
  async confirmEmail(@Body() dto: AccountTokenDto) {
    return this.accountService.confirmEmail(dto.token);
  }

  @Public()
  @ThrottleAuth()
  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Send a link to choose a new password, if the account exists' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.accountService.requestPasswordReset(dto.email);
  }

  @Public()
  @ThrottleAuth()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set a new password with the token from the link, and end all sessions' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.accountService.resetPassword(dto);
  }

  @Public()
  @Get('google')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Initiate Google OAuth2 authentication flow' })
  googleAuth() {
    // Handled by Passport Google strategy
  }

  @Public()
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Google OAuth2 callback handler' })
  async googleAuthCallback(
    @Req() req: Request & { user?: any },
    @Res() res: Response,
  ) {
    this.openWebsite(res, await this.authService.loginWithProvider(req.user, 'Google', req));
  }

  @Public()
  @Get('github')
  @UseGuards(AuthGuard('github'))
  @ApiOperation({ summary: 'Initiate GitHub OAuth2 authentication flow' })
  githubAuth() {
    // Handled by Passport GitHub strategy
  }

  @Public()
  @Get('github/callback')
  @UseGuards(AuthGuard('github'))
  @ApiOperation({ summary: 'GitHub OAuth2 callback handler' })
  async githubAuthCallback(
    @Req() req: Request & { user?: any },
    @Res() res: Response,
  ) {
    this.openWebsite(res, await this.authService.loginWithProvider(req.user, 'GitHub', req));
  }

  /** After Google or GitHub: into the app, or to the page that asks for the code. */
  private openWebsite(res: Response, result: LoginResult) {
    if ('step' in result) {
      setLoginStep(res, result.step);
      return res.redirect(`${env.FRONTEND_URL}/login?step=code`);
    }
    setAuthCookies(res, result);
    return res.redirect(`${env.FRONTEND_URL}/dashboard`);
  }
}
