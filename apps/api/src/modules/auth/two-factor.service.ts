import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, hkdfSync, randomBytes } from 'crypto';
import { Prisma, User } from '@threebugs/database';
import { TwoFactorStartDto } from '@threebugs/types';
import { env } from '../../core/env';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { countIn, forgetCount } from '../../core/rate-limit';
import { decrypt, encrypt } from '../../core/secret';
import { LoginWay } from '../audit';
import { assertIsThem } from './confirm-person';
import { ConfirmPersonDto } from './dto';
import { createSecret, findStep } from './one-time-code';
import { isFromBefore } from './strategies/jwt.strategy';

const APP = 'Three Bugs';
const HOUR = 60 * 60 * 1000;
const MAX_TRIES = 10;
const RECOVERY_CODES = 10;
const RECOVERY_BYTES = 10;
/** A key of its own, so that the first step of a login can never pass as a whole one. */
const STEP_KEY = Buffer.from(hkdfSync('sha256', env.JWT_SECRET, '', 'first step of a login', 32));

/** The columns of somebody who does not use it. */
export const NO_TWO_FACTOR = {
  twoFactorSecret: null,
  twoFactorEnabledAt: null,
  twoFactorLastStep: null,
  recoveryCodes: [],
} satisfies Prisma.UserUpdateInput;

/** People type the codes with spaces, dashes or big letters. */
const tidy = (code: string) => code.replace(/[\s-]/g, '').toLowerCase();
// A fast hash is enough: these are random, so nobody can guess them from a list of common ones.
const hashCode = (code: string) => createHash('sha256').update(tidy(code)).digest('hex');
const createRecoveryCode = () => randomBytes(RECOVERY_BYTES).toString('hex').match(/.{5}/g)!.join('-');

/** The second step of a login: a code from an app on the phone. */
@Injectable()
export class TwoFactorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
  ) {}

  /** Gives out a new secret. Nothing changes for the person before they enter the first code. */
  async start(userId: string, person: ConfirmPersonDto): Promise<TwoFactorStartDto> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    // An open laptop must not be enough to lock the owner of the account out.
    await assertIsThem(user, person);
    const secret = createSecret();
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, twoFactorEnabledAt: null },
      data: { twoFactorSecret: encrypt(secret) },
    });
    if (count === 0) throw new ConflictException('Two-factor login is already on');
    const label = `${encodeURIComponent(APP)}:${encodeURIComponent(user.email)}`;
    return { secret, address: `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(APP)}` };
  }

  /** Turns it on with the first code, and returns the recovery codes. They are never shown again. */
  async turnOn(userId: string, code: string): Promise<string[]> {
    const { email, twoFactorSecret } = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const step = twoFactorSecret && findStep(this.read(twoFactorSecret), tidy(code));
    if (!step) throw new BadRequestException('This code is not right. Wait for the next one and try again.');
    const recoveryCodes = Array.from({ length: RECOVERY_CODES }, createRecoveryCode);
    const { count } = await this.prisma.user.updateMany({
      // Of two requests at once only one may show its codes, and only for the secret that was checked.
      where: { id: userId, twoFactorEnabledAt: null, twoFactorSecret },
      data: { twoFactorEnabledAt: new Date(), twoFactorLastStep: step, recoveryCodes: recoveryCodes.map(hashCode) },
    });
    if (count === 0) throw new ConflictException('Two-factor login is already on');
    await this.tell(email, 'turned on', 'From now on, a login also asks for a code from your app. Keep your recovery codes in a safe place.');
    return recoveryCodes;
  }

  async turnOff(userId: string, code: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.twoFactorEnabledAt) throw new ConflictException('Two-factor login is already off');
    if (!(await this.useCode(user, code))) throw new BadRequestException('This code is not right');
    await this.prisma.user.update({ where: { id: userId }, data: NO_TWO_FACTOR });
    await this.tell(user.email, 'turned off', 'From now on, your password alone is enough to log in.');
  }

  /** For somebody who lost their phone and their codes. The caller checks who may do this. */
  async removeFrom({ id, email }: Pick<User, 'id' | 'email'>): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: NO_TWO_FACTOR });
    await this.tell(email, 'removed', 'An owner of your studio removed it. Log in and turn it on again with your new phone.');
  }

  /** Proof that the first step of a login was right. It opens nothing by itself. */
  createStep(userId: string, way: LoginWay): string {
    return this.jwt.sign({ sub: userId, way }, { secret: STEP_KEY, expiresIn: '10m' });
  }

  /** Who did the first step, and how. */
  async readStep(token: string): Promise<{ user: User; way: LoginWay }> {
    const step = await this.jwt
      .verifyAsync<{ sub: string; way: LoginWay; iat: number }>(token, { secret: STEP_KEY })
      .catch(() => null);
    const user = step && (await this.prisma.user.findUnique({ where: { id: step.sub } }));
    // After a new password, or when it was turned off since, the login starts from the beginning.
    if (!step || !user?.twoFactorEnabledAt || isFromBefore(user.passwordChangedAt, step.iat)) {
      throw new UnauthorizedException('This took too long. Start the login again.');
    }
    return { user, way: step.way };
  }

  /** True when the code was right. It cannot be used again after that. */
  async useCode({ id, twoFactorSecret }: User, code: string): Promise<boolean> {
    const key = `two-factor:${id}`;
    // Counted before the check, so that many tries at the same moment do not slip through.
    if ((await countIn(this.prisma, key, HOUR)) > MAX_TRIES) {
      throw new HttpException('Too many wrong codes. Try again in an hour.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const typed = tidy(code);
    const isRight = /^\d{6}$/.test(typed) ? await this.useAppCode(id, twoFactorSecret, typed) : await this.useRecoveryCode(id, typed);
    if (isRight) await forgetCount(this.prisma, key);
    return isRight;
  }

  private async useAppCode(id: string, storedSecret: string | null, code: string): Promise<boolean> {
    const step = storedSecret && findStep(this.read(storedSecret), code);
    if (!step) return false;
    // The condition is part of the update, so the same code sent twice at once works once.
    const { count } = await this.prisma.user.updateMany({
      where: { id, OR: [{ twoFactorLastStep: null }, { twoFactorLastStep: { lt: step } }] },
      data: { twoFactorLastStep: step },
    });
    return count > 0;
  }

  private async useRecoveryCode(id: string, code: string): Promise<boolean> {
    const hash = hashCode(code);
    const count = await this.prisma.$executeRaw`
      UPDATE "tb_users" SET "recoveryCodes" = array_remove("recoveryCodes", ${hash})
      WHERE "id" = ${id} AND ${hash} = ANY("recoveryCodes")`;
    return count > 0;
  }

  /** A new JWT_SECRET makes the stored secrets unreadable. The recovery codes do not depend on it. */
  private read(storedSecret: string): string {
    try {
      return decrypt(storedSecret);
    } catch {
      throw new ConflictException('The codes of your app do not work any more. Use a recovery code, then turn it off and on again.');
    }
  }

  private async tell(email: string, what: string, meaning: string): Promise<void> {
    await this.mail.sendLater(
      [email],
      `Two-factor login was ${what}`,
      `Two-factor login was ${what} for your account on Three Bugs Workspace.\n${meaning}\n\nIf this was not you, choose a new password at once and contact your studio.\n`,
    );
  }
}
