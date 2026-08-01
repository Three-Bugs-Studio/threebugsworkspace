import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../core/prisma/prisma.service';
import { CreateInvitationDto, AcceptInvitationDto } from './dto';
import { UserRole, InvitationStatus } from '@threebugs/types';

@Injectable()
export class InvitationService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async createInvitation(
    organizationId: string,
    invitedById: string,
    dto: CreateInvitationDto,
  ) {
    const existingMember = await this.prisma.user.findFirst({
      where: { email: dto.email.toLowerCase(), organizationId },
    });
    if (existingMember) {
      throw new ConflictException('User is already a member of this organization');
    }

    const token = randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    return this.prisma.organizationInvitation.create({
      data: {
        organizationId,
        email: dto.email.toLowerCase(),
        role: dto.role,
        token,
        invitedById,
        expiresAt,
        status: InvitationStatus.PENDING,
      },
    });
  }

  async listInvitations(organizationId: string) {
    return this.prisma.organizationInvitation.findMany({
      where: { organizationId, status: InvitationStatus.PENDING },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeInvitation(organizationId: string, invitationId: string) {
    const invitation = await this.prisma.organizationInvitation.findFirst({
      where: { id: invitationId, organizationId },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    return this.prisma.organizationInvitation.update({
      where: { id: invitationId },
      data: { status: InvitationStatus.REVOKED },
    });
  }

  async acceptInvitation(dto: AcceptInvitationDto) {
    const invitation = await this.prisma.organizationInvitation.findUnique({
      where: { token: dto.token },
      include: { organization: { include: { workspaces: true } } },
    });

    if (
      !invitation ||
      invitation.status !== InvitationStatus.PENDING ||
      invitation.expiresAt < new Date()
    ) {
      throw new BadRequestException('Invitation is invalid, expired, or already used');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const workspaceId = invitation.organization.workspaces[0]?.id || null;

    let user = await this.prisma.user.findUnique({
      where: { email: invitation.email },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: invitation.email,
          name: dto.name,
          passwordHash,
          role: invitation.role,
          organizationId: invitation.organizationId,
          workspaceId,
        },
      });
    } else {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          organizationId: invitation.organizationId,
          workspaceId,
          role: invitation.role,
        },
      });
    }

    await this.prisma.organizationInvitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.ACCEPTED },
    });

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role as unknown as UserRole,
      organizationId: user.organizationId,
      workspaceId: user.workspaceId,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_SECRET || 'super-secret-key-change-in-production',
      expiresIn: '15m',
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_REFRESH_SECRET || 'super-secret-refresh-key-change-in-production',
      expiresIn: '7d',
    });

    const tokenHash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as unknown as UserRole,
        organizationId: user.organizationId,
        workspaceId: user.workspaceId,
        createdAt: user.createdAt,
      },
    };
  }
}
