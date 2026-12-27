import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { Prisma } from '@threebugs/database';
import { PrismaService } from '../../core/prisma/prisma.service';
import { LoginLogService, LoginWay, Visit } from '../audit';
import { findSessionEnd, mustTurnOnTwoFactor } from '../workspace/studio-rules';
import { RegisterDto, LoginDto } from './dto';
import { TwoFactorService } from './two-factor.service';
import { JwtPayload, AuthTokenResult, AuthUserResponse, LoginResult, ProviderProfile, SessionUser } from './types';
import { UserRole } from '@threebugs/types';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private loginLog: LoginLogService,
    private twoFactor: TwoFactorService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokenResult> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (existingUser) {
      throw new ConflictException('An account with this email address already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.createOwner(
      { email: dto.email.toLowerCase(), name: dto.name, passwordHash, provider: 'local' },
      dto.studioName,
    );

    return this.issueTokens(user);
  }

  /** For people who are in no studio, such as after a studio removed them. */
  async startStudio(userId: string): Promise<AuthTokenResult> {
    const user = await this.prisma.$transaction(async (tx) => {
      const { name } = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      const studio = await this.createStudio(tx, name);
      // The condition is checked by the update itself, so two clicks at once make one studio.
      const { count } = await tx.user.updateMany({ where: { id: userId, organizationId: null }, data: studio });
      if (count === 0) {
        throw new ConflictException('You are already in a studio');
      }
      return tx.user.findUniqueOrThrow({ where: { id: userId } });
    });
    return this.issueTokens(user);
  }

  /** Creates the account and its studio together: when one fails, neither stays. */
  private async createOwner(data: Prisma.UserUncheckedCreateInput, studioName?: string) {
    try {
      return await this.prisma.$transaction(async (tx) =>
        tx.user.create({ data: { ...data, ...(await this.createStudio(tx, data.name, studioName)) } }),
      );
    } catch (err: any) {
      // Another request with the same address was faster.
      if (err?.code === 'P2002') {
        throw new ConflictException('An account with this email address already exists');
      }
      throw err;
    }
  }

  /** Returns what makes a user the owner of the new studio. */
  private async createStudio(tx: Prisma.TransactionClient, ownerName: string, studioName?: string) {
    const { id, workspaces } = await tx.organization.create({
      data: {
        name: studioName || `${ownerName}'s studio`,
        slug: `org-${randomUUID()}`,
        workspaces: { create: { name: 'Default Workspace', slug: `ws-${randomUUID()}` } },
      },
      include: { workspaces: true },
    });
    return { role: UserRole.OWNER, organizationId: id, workspaceId: workspaces[0].id };
  }

  async login(dto: LoginDto, visit: Visit): Promise<LoginResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    const isMatch = user?.passwordHash && (await bcrypt.compare(dto.password, user.passwordHash));
    if (!isMatch) {
      if (user) await this.loginLog.failed(user, visit);
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.finishLogin(user, 'password', visit);
  }

  /** Google and GitHub. */
  async loginWithProvider(profile: ProviderProfile, way: LoginWay, visit: Visit): Promise<LoginResult> {
    return this.finishLogin(await this.findOrCreateUser(profile), way, visit);
  }

  /** The second step, for people who turned on two-factor login. */
  async loginWithCode(step: string, code: string, visit: Visit): Promise<AuthTokenResult> {
    const { user, way } = await this.twoFactor.readStep(step);
    if (!(await this.twoFactor.useCode(user, code))) {
      await this.loginLog.failed(user, visit);
      throw new UnauthorizedException('This code is not right. Wait for the next one and try again.');
    }
    return this.startSession(user, way, visit);
  }

  /** Whoever turned on two-factor login must enter a code before there is a session. */
  private async finishLogin(user: SessionUser, way: LoginWay, visit: Visit): Promise<LoginResult> {
    return user.twoFactorEnabledAt ? { step: this.twoFactor.createStep(user.id, way) } : this.startSession(user, way, visit);
  }

  private async startSession(user: SessionUser, way: LoginWay, visit: Visit): Promise<AuthTokenResult> {
    const result = await this.issueTokens(user);
    await this.loginLog.succeeded(user, way, visit);
    return result;
  }

  private async findOrCreateUser(profile: ProviderProfile) {
    const linked = await this.prisma.user.findFirst({
      where: { provider: profile.provider, providerId: profile.providerId },
    });
    if (linked) {
      return linked;
    }

    let user = await this.prisma.user.findUnique({
      where: { email: profile.email.toLowerCase() },
    });

    if (!user) {
      user = await this.createOwner({
        email: profile.email.toLowerCase(),
        name: profile.name,
        avatarUrl: profile.avatarUrl,
        provider: profile.provider,
        providerId: profile.providerId,
        emailVerifiedAt: new Date(),
      });
    } else if (!user.emailVerifiedAt) {
      // Whoever registered this address never proved they own it, so their password must not open the real owner's account.
      throw new ConflictException('An account with this email already exists. Log in with your password.');
    } else if (!user.providerId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          provider: profile.provider,
          providerId: profile.providerId,
          avatarUrl: profile.avatarUrl || user.avatarUrl,
        },
      });
    }

    return user;
  }

  async refreshToken(refreshToken: string): Promise<AuthTokenResult> {
    const where = { tokenHash: hashToken(refreshToken), isRevoked: false, expiresAt: { gt: new Date() } };
    const stored = await this.prisma.refreshToken.findFirst({ where, include: { user: true } });
    // Each token works once: of two requests racing with the same token, only one deletes the row.
    if (!stored || (await this.prisma.refreshToken.deleteMany({ where })).count === 0) {
      throw new UnauthorizedException('Your session has ended. Log in again.');
    }
    return this.issueTokens(stored.user, stored.sessionEndsAt, stored.loggedInAt);
  }

  /** Ends one session. The others of this person go on. */
  async logout(userId: string, refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, tokenHash: hashToken(refreshToken) },
      data: { isRevoked: true },
    });
  }

  /**
   * With an end, the session comes from the company login and refreshing does not go beyond it.
   * The rule of the studio can end it earlier, counted from the login.
   */
  async issueTokens(
    user: SessionUser,
    sessionEndsAt: Date | null = null,
    loggedInAt: Date | null = new Date(),
  ): Promise<AuthTokenResult> {
    if (!sessionEndsAt) await this.assertNoCompanyLogin(user);
    const ruleEndsAt = await findSessionEnd(this.prisma, user, loggedInAt);
    if (ruleEndsAt && ruleEndsAt <= new Date()) {
      throw new UnauthorizedException('Your session has ended. Log in again.');
    }
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role as unknown as UserRole,
      organizationId: user.organizationId,
      workspaceId: user.workspaceId,
      // The company asks for its own second step.
      ...(!sessionEndsAt && (await mustTurnOnTwoFactor(this.prisma, user)) && { needsTwoFactor: true }),
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = randomBytes(32).toString('hex');
    const inAWeek = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(Math.min(inAWeek, ...[sessionEndsAt, ruleEndsAt].flatMap((end) => end?.getTime() ?? [])));

    // Old sessions are of no use to anyone, so each new one clears them away.
    await this.prisma.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
        sessionEndsAt,
        loggedInAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: this.mapUserToResponse(user),
    };
  }

  /** Passwords, Google and GitHub are closed to a team that must use its company login. */
  private async assertNoCompanyLogin({ role, organizationId }: { role: any; organizationId?: string | null }) {
    if (!organizationId || role === UserRole.OWNER || role === UserRole.CLIENT) return;
    const sso = await this.prisma.ssoConnection.findUnique({ where: { organizationId } });
    if (sso?.isRequired) {
      throw new UnauthorizedException('Your studio uses its company login. Open the login link that your studio gave you.');
    }
  }

  private mapUserToResponse(user: SessionUser): AuthUserResponse {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as unknown as UserRole,
      avatarUrl: user.avatarUrl,
      organizationId: user.organizationId,
      workspaceId: user.workspaceId,
      createdAt: user.createdAt,
    };
  }
}
