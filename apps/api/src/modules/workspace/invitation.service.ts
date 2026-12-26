import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { Prisma } from '@threebugs/database';
import { UserRole, InvitationPreviewDto, InvitationStatus, JwtPayload } from '@threebugs/types';
import { env } from '../../core/env';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { AuthTokenResult } from '../auth/types';
import { CreateInvitationDto, AcceptInvitationDto } from './dto';
import { assertMayJoinTeam } from './studio-rules';
import { assertOwnProjects, lockMembers } from './members.service';

// The token is left out on purpose: only the invited mailbox may see it.
const PUBLIC_FIELDS = {
  id: true,
  organizationId: true,
  email: true,
  role: true,
  invitedById: true,
  projectIds: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class InvitationService {
  private readonly logger = new Logger(InvitationService.name);

  constructor(
    private prisma: PrismaService,
    private authService: AuthService,
    private mailService: MailService,
  ) {}

  async createInvitation(organizationId: string, inviter: JwtPayload, dto: CreateInvitationDto) {
    if (dto.role === UserRole.OWNER && inviter.role !== UserRole.OWNER) {
      throw new ForbiddenException('Only an owner can invite another owner');
    }

    const email = dto.email.toLowerCase();
    await assertMayJoinTeam(this.prisma, organizationId, { email, role: dto.role });
    const existingMember = await this.prisma.user.findFirst({ where: { email, organizationId } });
    if (existingMember) {
      throw new ConflictException('This person is already in your studio');
    }

    const projectIds = dto.role === UserRole.CLIENT ? (dto.projectIds ?? []) : [];
    await assertOwnProjects(this.prisma, organizationId, projectIds);

    const token = randomBytes(24).toString('hex');
    const { organization, ...invitation } = await this.prisma.organizationInvitation.create({
      data: {
        organizationId,
        email,
        role: dto.role,
        token,
        invitedById: inviter.sub,
        projectIds,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: InvitationStatus.PENDING,
      },
      select: { ...PUBLIC_FIELDS, organization: { select: { name: true } } },
    });

    try {
      await this.mailService.send(
        email,
        `${organization.name} invites you to Three Bugs Workspace`,
        `${organization.name} invites you to work together on Three Bugs Workspace.\n\nOpen this link within 7 days:\n${env.FRONTEND_URL}/invite?token=${token}\n`,
      );
    } catch (err: any) {
      // Nobody can use an invitation whose email was not sent.
      this.logger.error(`Invitation email failed: ${err.message}`);
      await this.prisma.organizationInvitation.delete({ where: { id: invitation.id } });
      throw new ServiceUnavailableException('The invitation email could not be sent. Please try again.');
    }

    // Only the newest link works, so an older one cannot bring back other rights.
    await this.prisma.organizationInvitation.updateMany({
      where: { organizationId, email, status: InvitationStatus.PENDING, createdAt: { lt: invitation.createdAt } },
      data: { status: InvitationStatus.REVOKED },
    });
    return invitation;
  }

  async listInvitations(organizationId: string) {
    return this.prisma.organizationInvitation.findMany({
      where: { organizationId, status: InvitationStatus.PENDING },
      orderBy: { createdAt: 'desc' },
      select: PUBLIC_FIELDS,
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
      select: PUBLIC_FIELDS,
    });
  }

  /** Whoever holds the token owns the invited mailbox, so they may know if it already has an account. */
  async previewInvitation(token: string): Promise<InvitationPreviewDto> {
    const invitation = await this.prisma.organizationInvitation.findFirst({
      where: { token, status: InvitationStatus.PENDING, expiresAt: { gt: new Date() } },
      include: { organization: true },
    });
    if (!invitation) {
      throw new BadRequestException('Invitation is invalid, expired, or already used');
    }
    const { email, role, organization } = invitation;
    const hasAccount = (await this.prisma.user.count({ where: { email } })) > 0;
    return { organizationName: organization.name, email, role: role as UserRole, hasAccount };
  }

  /** For people without an account: creates it. */
  async acceptInvitation(dto: AcceptInvitationDto): Promise<AuthTokenResult> {
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.$transaction(async (tx) => {
      const { email, role, organizationId, workspaceId, clientProjects } = await this.claimInvitation(tx, dto.token);
      if (await tx.user.findUnique({ where: { email } })) {
        throw new ConflictException('You already have an account. Log in, then open the link again to join.');
      }
      return tx.user.create({
        data: {
          email,
          name: dto.name,
          passwordHash,
          role,
          organizationId,
          workspaceId,
          emailVerifiedAt: new Date(),
          clientProjects: { create: clientProjects },
        },
      });
    });

    return this.authService.issueTokens(user);
  }

  /** For people with an account: moves them, and only if they are logged in as the invited person. */
  async joinOrganization(userId: string, token: string): Promise<AuthTokenResult> {
    const user = await this.prisma.$transaction(async (tx) => {
      const { email, role, organizationId, workspaceId, clientProjects } = await this.claimInvitation(tx, token);
      const current = await tx.user.findUnique({ where: { id: userId } });
      if (current?.email !== email) {
        throw new ForbiddenException('This invitation is for a different email address');
      }
      await this.assertOrganizationNotAbandoned(tx, current);
      return tx.user.update({
        where: { id: userId },
        data: {
          role,
          organizationId,
          workspaceId,
          emailVerifiedAt: current.emailVerifiedAt ?? new Date(),
          clientProjects: { deleteMany: {}, create: clientProjects },
        },
      });
    });

    return this.authService.issueTokens(user);
  }

  private async claimInvitation(tx: Prisma.TransactionClient, token: string) {
    // The conditional update makes the token single-use when two requests arrive together.
    const { count } = await tx.organizationInvitation.updateMany({
      where: { token, status: InvitationStatus.PENDING, expiresAt: { gt: new Date() } },
      data: { status: InvitationStatus.ACCEPTED },
    });
    if (count === 0) {
      throw new BadRequestException('Invitation is invalid, expired, or already used');
    }
    const { email, role, organizationId, organization, projectIds } = await tx.organizationInvitation.findUniqueOrThrow({
      where: { token },
      include: { organization: { include: { workspaces: true } } },
    });
    // The owner can have changed the rule since the invitation was sent.
    await assertMayJoinTeam(tx, organizationId, { email, role });
    // Whoever joined with one link must not raise their rights with another one.
    await tx.organizationInvitation.updateMany({
      where: { organizationId, email, status: InvitationStatus.PENDING },
      data: { status: InvitationStatus.REVOKED },
    });
    // A project may have been deleted since the invitation was sent.
    const projects = await tx.project.findMany({
      where: { id: { in: projectIds }, organizationId },
      select: { id: true },
    });
    return {
      email,
      role,
      organizationId,
      workspaceId: organization.workspaces[0]?.id || null,
      clientProjects: projects.map(({ id }) => ({ projectId: id })),
    };
  }

  /** A user belongs to one organization, so its last owner leaving would lock everyone out of its projects. */
  private async assertOrganizationNotAbandoned(
    tx: Prisma.TransactionClient,
    user: { id: string; role: string; organizationId: string | null },
  ) {
    const { id, role, organizationId } = user;
    if (role !== UserRole.OWNER || !organizationId) return;

    await lockMembers(tx, organizationId);
    const others = { organizationId, id: { not: id } };
    if (await tx.user.count({ where: { ...others, role: UserRole.OWNER } })) return;
    if ((await tx.user.count({ where: others })) || (await tx.project.count({ where: { organizationId } }))) {
      throw new ConflictException('You are the only owner of your studio. Add another owner before you leave it.');
    }
  }
}
