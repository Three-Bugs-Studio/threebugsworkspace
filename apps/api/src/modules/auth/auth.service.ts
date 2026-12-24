import { Injectable, UnauthorizedException, BadRequestException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../core/prisma/prisma.service';
import { RegisterDto, LoginDto } from './dto';
import { JwtPayload, AuthTokenResult, AuthUserResponse } from './types';
import { UserRole } from '@threebugs/types';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokenResult> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (existingUser) {
      throw new ConflictException('An account with this email address already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const orgSlug = dto.organizationSlug || `org-${Date.now()}`;
    const wsSlug = dto.workspaceSlug || `ws-${Date.now()}`;

    const organization = await this.prisma.organization.create({
      data: {
        name: `${dto.name}'s Organization`,
        slug: orgSlug,
        workspaces: {
          create: {
            name: 'Default Workspace',
            slug: wsSlug,
          },
        },
      },
      include: { workspaces: true },
    });

    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        name: dto.name,
        passwordHash,
        role: UserRole.OWNER,
        organizationId: organization.id,
        workspaceId: organization.workspaces[0]?.id || null,
        provider: 'local',
      },
    });

    return this.issueTokens(user);
  }

  async login(dto: LoginDto): Promise<AuthTokenResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.issueTokens(user);
  }

  async validateOAuthUser(profile: {
    provider: string;
    providerId: string;
    email: string;
    name: string;
    avatarUrl?: string | null;
  }): Promise<AuthTokenResult> {
    const linked = await this.prisma.user.findFirst({
      where: { provider: profile.provider, providerId: profile.providerId },
    });
    if (linked) {
      return this.issueTokens(linked);
    }

    let user = await this.prisma.user.findUnique({
      where: { email: profile.email.toLowerCase() },
    });

    if (!user) {
      const orgSlug = `org-${Date.now()}`;
      const wsSlug = `ws-${Date.now()}`;
      const org = await this.prisma.organization.create({
        data: {
          name: `${profile.name}'s Org`,
          slug: orgSlug,
          workspaces: { create: { name: 'Default Workspace', slug: wsSlug } },
        },
        include: { workspaces: true },
      });

      user = await this.prisma.user.create({
        data: {
          email: profile.email.toLowerCase(),
          name: profile.name,
          avatarUrl: profile.avatarUrl,
          provider: profile.provider,
          providerId: profile.providerId,
          emailVerifiedAt: new Date(),
          role: UserRole.OWNER,
          organizationId: org.id,
          workspaceId: org.workspaces[0]?.id || null,
        },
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

    return this.issueTokens(user);
  }

  async refreshToken(refreshToken: string): Promise<AuthTokenResult> {
    const where = { tokenHash: hashToken(refreshToken), isRevoked: false, expiresAt: { gt: new Date() } };
    const stored = await this.prisma.refreshToken.findFirst({ where, include: { user: true } });
    // Each token works once: of two requests racing with the same token, only one deletes the row.
    if (!stored || (await this.prisma.refreshToken.deleteMany({ where })).count === 0) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    return this.issueTokens(stored.user);
  }

  async logout(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, isRevoked: false },
      data: { isRevoked: true },
    });
  }

  async getProfile(userId: string): Promise<AuthUserResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('User profile not found');
    }
    return this.mapUserToResponse(user);
  }

  async issueTokens(user: {
    id: string;
    email: string;
    name: string;
    role: any;
    avatarUrl?: string | null;
    organizationId?: string | null;
    workspaceId?: string | null;
    createdAt: Date;
  }): Promise<AuthTokenResult> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role as unknown as UserRole,
      organizationId: user.organizationId,
      workspaceId: user.workspaceId,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: this.mapUserToResponse(user),
    };
  }

  private mapUserToResponse(user: {
    id: string;
    email: string;
    name: string;
    role: any;
    avatarUrl?: string | null;
    organizationId?: string | null;
    workspaceId?: string | null;
    createdAt: Date;
  }): AuthUserResponse {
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
