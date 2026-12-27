import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { AccountTokenType, Prisma } from '@threebugs/database';
import { Plan, ProfileDto } from '@threebugs/types';
import { env } from '../../core/env';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { PlansService } from '../plans';
import { MEMBER_ACCESS_CHANGED } from '../workspace/members.service';
import { hashToken } from './auth.service';
import { ChangeEmailDto, ResetPasswordDto, UpdateProfileDto } from './dto';

const HOUR = 60 * 60 * 1000;
const PROFILE = {
  id: true,
  email: true,
  name: true,
  role: true,
  avatarUrl: true,
  organizationId: true,
  workspaceId: true,
  createdAt: true,
  timezone: true,
  mutedNotifications: true,
  emailNotifications: true,
  dueReminders: true,
  guideDoneAt: true,
} satisfies Prisma.UserSelect;

/** What people change about their own account. */
@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly eventBus: EventBusService,
    private readonly plans: PlansService,
  ) {}

  async getProfile(userId: string): Promise<ProfileDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { ...PROFILE, passwordHash: true, twoFactorEnabledAt: true, recoveryCodes: true },
    });
    if (!user) {
      throw new UnauthorizedException('User profile not found');
    }
    const organization =
      user.organizationId &&
      (await this.prisma.organization.findUnique({
        where: { id: user.organizationId },
        select: { name: true, locale: true, currency: true, timezone: true, weekStartsOn: true },
      }));
    const { passwordHash, twoFactorEnabledAt, recoveryCodes, ...profile } = user;
    return {
      ...profile,
      hasPassword: Boolean(passwordHash),
      // Whoever gets this far in is not kept out. Only the own profile can say otherwise.
      needsTwoFactor: false,
      twoFactor: { isOn: Boolean(twoFactorEnabledAt), recoveryCodesLeft: recoveryCodes.length },
      organization: organization || null,
      // Someone without a studio has nothing to limit.
      plan: user.organizationId ? await this.plans.getPlan(user.organizationId) : Plan.FREE,
    } as ProfileDto;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<ProfileDto> {
    await this.prisma.user.update({ where: { id: userId }, data: { ...dto, name: dto.name?.trim() } });
    return this.getProfile(userId);
  }

  /** After the end of the guide for new people, or when they skip it. */
  async finishGuide(userId: string): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { guideDoneAt: new Date() } });
  }

  /** The address changes only after somebody opened the link in the new mailbox. */
  async requestEmailChange(userId: string, dto: ChangeEmailDto): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    // An open laptop must not be enough to take over the account.
    if (user.passwordHash && !(await bcrypt.compare(dto.password ?? '', user.passwordHash))) {
      throw new BadRequestException('The password is wrong');
    }
    const newEmail = dto.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email: newEmail } })) {
      throw new ConflictException('An account with this email address already exists');
    }
    const token = await this.createToken(userId, AccountTokenType.EMAIL_CHANGE, newEmail);
    try {
      await this.mail.send(
        newEmail,
        'Confirm your new email address',
        `Open this link within one hour to use this address for Three Bugs Workspace:\n${env.FRONTEND_URL}/confirm-email?token=${token}\n\nIf you did not ask for this, ignore this email.\n`,
      );
    } catch (err: any) {
      this.logger.error(`Confirmation email failed: ${err.message}`);
      throw new ServiceUnavailableException('The confirmation email could not be sent. Please try again.');
    }
  }

  async confirmEmail(token: string) {
    const { user, oldEmail } = await this.useToken(AccountTokenType.EMAIL_CHANGE, token, async (tx, stored) => {
      const { email: oldEmail } = await tx.user.findUniqueOrThrow({ where: { id: stored.userId } });
      // A reset link that is still in the old mailbox must stop working.
      await tx.accountToken.deleteMany({ where: { userId: stored.userId } });
      const user = await tx.user
        .update({
          where: { id: stored.userId },
          data: { email: stored.newEmail!, emailVerifiedAt: new Date() },
          select: PROFILE,
        })
        .catch((err) => {
          if (err?.code === 'P2002') {
            throw new ConflictException('An account with this email address already exists');
          }
          throw err;
        });
      return { user, oldEmail };
    });
    await this.mail.sendLater(
      [oldEmail],
      'Your email address was changed',
      `Your account on Three Bugs Workspace now uses ${user.email}.\n\nIf this was not you, contact your studio at once.\n`,
    );
    return { user };
  }

  /** Never tells whether the account exists: the answer is the same and does not wait for the email. */
  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) return;
    const token = await this.createToken(user.id, AccountTokenType.PASSWORD_RESET);
    await this.mail.sendLater(
      [user.email],
      'Choose a new password',
      `Open this link within one hour to choose a new password for Three Bugs Workspace:\n${env.FRONTEND_URL}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email. Your password stays the same.\n`,
    );
  }

  /** For a lost device: also ends sessions whose access token has not expired yet. */
  async endSessions(userId: string) {
    await this.prisma.$transaction([
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
      this.prisma.user.update({ where: { id: userId }, data: { passwordChangedAt: new Date() } }),
    ]);
    this.eventBus.emit(MEMBER_ACCESS_CHANGED, userId);
  }

  /** Ends every open session, because somebody else may know the old password. */
  async resetPassword({ token, password }: ResetPasswordDto) {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.useToken(AccountTokenType.PASSWORD_RESET, token, async (tx, { userId }) => {
      await tx.refreshToken.deleteMany({ where: { userId } });
      await tx.accountToken.deleteMany({ where: { userId } });
      return tx.user.update({
        where: { id: userId },
        // The link went to this mailbox, so whoever opened it owns the address.
        data: { passwordHash, passwordChangedAt: new Date(), emailVerifiedAt: new Date() },
        select: PROFILE,
      });
    });
    this.eventBus.emit(MEMBER_ACCESS_CHANGED, user.id);
    return { user };
  }

  /** Only the newest link of each kind works. */
  private async createToken(userId: string, type: AccountTokenType, newEmail?: string): Promise<string> {
    const token = randomBytes(24).toString('hex');
    await this.prisma.$transaction([
      this.prisma.accountToken.deleteMany({ where: { userId, type } }),
      this.prisma.accountToken.create({
        data: { userId, type, newEmail, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + HOUR) },
      }),
    ]);
    return token;
  }

  private async useToken<T>(
    type: AccountTokenType,
    token: string,
    use: (tx: Prisma.TransactionClient, stored: { userId: string; newEmail: string | null }) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      const where = { tokenHash: hashToken(token), type, expiresAt: { gt: new Date() } };
      const stored = await tx.accountToken.findFirst({ where });
      // Of two requests with the same link, only one deletes the row.
      if (!stored || (await tx.accountToken.deleteMany({ where })).count === 0) {
        throw new BadRequestException('This link was already used or is too old. Ask for a new one.');
      }
      return use(tx, stored);
    });
  }
}
