import {
  Controller,
  Post,
  Get,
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
import { AuthService } from './auth.service';
import { clearAuthCookies, setAuthCookies } from './auth-cookies';
import { RegisterDto, LoginDto, RefreshTokenDto } from './dto';
import { Public, CurrentUser, ThrottleAuth } from './decorators';
import { AuthTokenResult } from './types';
import { SkipAudit } from '../audit/skip-audit.decorator';

@ApiTags('Auth & Security')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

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

  @Public()
  @ThrottleAuth()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate user credentials' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Omit<AuthTokenResult, 'refreshToken'>> {
    const result = await this.authService.login(dto);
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
      throw new UnauthorizedException('Refresh token missing');
    }
    const result = await this.authService.refreshToken(refreshToken);
    setAuthCookies(res, result);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke active session and clear authentication cookies' })
  async logout(
    @CurrentUser('sub') userId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    if (userId) {
      await this.authService.logout(userId);
    }
    clearAuthCookies(res);
    return { message: 'Logged out successfully' };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Fetch authenticated user profile' })
  async getMe(@CurrentUser('sub') userId: string) {
    return this.authService.getProfile(userId);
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
    const result = await this.authService.validateOAuthUser(req.user);
    setAuthCookies(res, result);
    return res.redirect(`${env.FRONTEND_URL}/dashboard`);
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
    const result = await this.authService.validateOAuthUser(req.user);
    setAuthCookies(res, result);
    return res.redirect(`${env.FRONTEND_URL}/dashboard`);
  }
}
