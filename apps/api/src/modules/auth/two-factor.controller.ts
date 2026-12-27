import { Body, Controller, Delete, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { SkipAudit } from '../audit';
import { clearLoginStep, readLoginStep, setAuthCookies } from './auth-cookies';
import { AuthService } from './auth.service';
import { AllowWithoutTwoFactor, CurrentUser, Public, ThrottleAuth } from './decorators';
import { ConfirmPersonDto, TwoFactorCodeDto } from './dto';
import { TwoFactorService } from './two-factor.service';

@ApiTags('Auth & Security')
@Controller('auth')
export class TwoFactorController {
  constructor(
    private readonly auth: AuthService,
    private readonly twoFactor: TwoFactorService,
  ) {}

  // The service writes the entry, together with the ones of the other ways to log in.
  @SkipAudit()
  @Public()
  @ThrottleAuth()
  @Post('two-factor')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finish a login with a code' })
  async enterCode(@Body() { code }: TwoFactorCodeDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.loginWithCode(readLoginStep(req), code, req);
    clearLoginStep(res);
    setAuthCookies(res, result);
    return { accessToken: result.accessToken, user: result.user };
  }

  // Nothing changes yet. Turning it on is what the log is about.
  @SkipAudit()
  @AllowWithoutTwoFactor()
  @ThrottleAuth()
  @Post('me/two-factor')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a secret for the app on the phone' })
  async startTwoFactor(@CurrentUser('sub') userId: string, @Body() dto: ConfirmPersonDto) {
    return this.twoFactor.start(userId, dto);
  }

  @AllowWithoutTwoFactor()
  @ThrottleAuth()
  @Post('me/two-factor/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Turn on two-factor login with the first code, and get the recovery codes' })
  async turnOnTwoFactor(@CurrentUser('sub') userId: string, @Body() { code }: TwoFactorCodeDto) {
    return { recoveryCodes: await this.twoFactor.turnOn(userId, code) };
  }

  @ThrottleAuth()
  @Delete('me/two-factor')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Turn off two-factor login with a code' })
  async turnOffTwoFactor(@CurrentUser('sub') userId: string, @Body() { code }: TwoFactorCodeDto) {
    await this.twoFactor.turnOff(userId, code);
  }
}
