import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CacheProvider, Profile, SAML, ValidateInResponseTo } from '@node-saml/node-saml';
import { X509Certificate } from 'crypto';
import { SsoDto, UserRole } from '@threebugs/types';
import { SsoConnection } from '@threebugs/database';
import { env } from '../../core/env';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AuditService, LoginLogService, Visit } from '../audit';
import { assertMayJoinTeam } from '../workspace/studio-rules';
import { AuthService } from './auth.service';
import { SaveSsoDto } from './dto/sso.dto';
import { AuthTokenResult } from './types';

const HOUR = 60 * 60 * 1000;
const EMAIL_ATTRIBUTES = [
  'email',
  'mail',
  'urn:oid:0.9.2342.19200300.100.1.3',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
];
const NAME_ATTRIBUTES = [
  'displayName',
  'name',
  'http://schemas.microsoft.com/identity/claims/displayname',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name',
];

const loginUrl = (organizationId: string) => `${env.API_URL}/api/v1/auth/sso/${organizationId}`;

const readFirst = (profile: Profile, names: string[]) =>
  names.map((name) => [profile[name]].flat()[0]).find((value): value is string => typeof value === 'string' && value !== '');

/** Accepts the text between BEGIN and END alone, because many identity providers show only that. */
function toPem(certificate: string): string {
  const content = certificate.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  try {
    return new X509Certificate(Buffer.from(content, 'base64')).toString();
  } catch {
    throw new BadRequestException('This is not a certificate. Copy the X.509 certificate of your identity provider.');
  }
}

/** Login through the identity provider of a company, with SAML. */
@Injectable()
export class SsoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
    private readonly loginLog: LoginLogService,
  ) {}

  async get(organizationId: string): Promise<SsoDto> {
    const row = await this.prisma.ssoConnection.findUnique({ where: { organizationId } });
    return {
      connection: row && {
        entryPoint: row.entryPoint,
        issuer: row.issuer,
        certificate: row.certificate,
        groupAttribute: row.groupAttribute,
        adminGroup: row.adminGroup ?? '',
        memberGroup: row.memberGroup ?? '',
        sessionHours: row.sessionHours,
        isRequired: row.isRequired,
      },
      loginUrl: loginUrl(organizationId),
      callbackUrl: `${loginUrl(organizationId)}/callback`,
    };
  }

  async save(organizationId: string, dto: SaveSsoDto): Promise<void> {
    const data = {
      ...dto,
      issuer: dto.issuer.trim(),
      certificate: toPem(dto.certificate),
      adminGroup: dto.adminGroup.trim() || null,
      memberGroup: dto.memberGroup.trim() || null,
    };
    await this.prisma.ssoConnection.upsert({
      where: { organizationId },
      create: { organizationId, ...data },
      update: data,
    });
  }

  async delete(organizationId: string): Promise<void> {
    await this.prisma.ssoConnection.deleteMany({ where: { organizationId } });
  }

  /** The page of the identity provider to send the person to. It sends the state back unchanged. */
  async start(organizationId: string, state: string): Promise<string> {
    return this.createSaml(await this.getConnection(organizationId)).getAuthorizeUrlAsync(state, {});
  }

  async finish(organizationId: string, SAMLResponse: string, visit: Visit): Promise<AuthTokenResult> {
    const connection = await this.getConnection(organizationId);
    const { profile } = await this.createSaml(connection).validatePostResponseAsync({ SAMLResponse });
    if (!profile || profile.issuer !== connection.issuer) {
      throw new ForbiddenException('The answer comes from another identity provider');
    }
    const user = await this.findOrCreateUser(connection, profile);
    const result = await this.auth.issueTokens(user, new Date(Date.now() + connection.sessionHours * HOUR));
    await this.loginLog.succeeded(user, 'company login', visit);
    return result;
  }

  private async findOrCreateUser(connection: SsoConnection, profile: Profile) {
    const { organizationId } = connection;
    const email = (readFirst(profile, EMAIL_ATTRIBUTES) ?? profile.nameID)?.toLowerCase();
    if (!email?.includes('@')) {
      throw new ForbiddenException('The identity provider sent no email address');
    }
    const role = this.findRole(connection, profile);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user) {
      // A studio chooses its own identity provider, so that one must never open an account outside the studio.
      if (user.organizationId !== organizationId) {
        throw new ForbiddenException('This email address belongs to an account outside the studio');
      }
      const isFixed = user.role === UserRole.OWNER || user.role === UserRole.CLIENT;
      if (isFixed || !role || user.role === role) return user;
      const changed = await this.prisma.user.update({ where: { id: user.id }, data: { role } });
      const changes = { role: { from: user.role, to: role } };
      await this.audit.recordSystem(organizationId, 'changeRole', `/organizations/members/${user.id}`, changes);
      return changed;
    }
    await assertMayJoinTeam(this.prisma, organizationId, { email, role: role ?? UserRole.MEMBER });
    const workspace = await this.prisma.workspace.findFirst({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    return this.prisma.user.create({
      data: {
        email,
        name: readFirst(profile, NAME_ATTRIBUTES) ?? email.split('@')[0],
        role: role ?? UserRole.MEMBER,
        organizationId,
        workspaceId: workspace?.id,
        // Not verified: only the studio says that this address belongs to them.
        provider: 'saml',
      },
    });
  }

  /** Undefined when no groups are set: then the role stays as it was chosen in the app. */
  private findRole({ adminGroup, memberGroup, groupAttribute }: SsoConnection, profile: Profile): UserRole | undefined {
    if (!adminGroup && !memberGroup) return undefined;
    const groups = [profile[groupAttribute]].flat();
    if (adminGroup && groups.includes(adminGroup)) return UserRole.ADMIN;
    if (memberGroup && !groups.includes(memberGroup)) {
      throw new ForbiddenException('This person is in no group that may use the studio');
    }
    return UserRole.MEMBER;
  }

  private async getConnection(organizationId: string): Promise<SsoConnection> {
    const connection = await this.prisma.ssoConnection.findUnique({ where: { organizationId } });
    if (!connection) {
      throw new NotFoundException('This studio has no company login');
    }
    return connection;
  }

  private createSaml({ organizationId, entryPoint, issuer, certificate }: SsoConnection) {
    return new SAML({
      entryPoint,
      idpCert: certificate,
      idpIssuer: issuer,
      issuer: loginUrl(organizationId),
      audience: loginUrl(organizationId),
      callbackUrl: `${loginUrl(organizationId)}/callback`,
      // The assertion holds everything that is read. Some providers sign only that.
      wantAssertionsSigned: true,
      wantAuthnResponseSigned: false,
      // The company decides how people prove who they are.
      disableRequestedAuthnContext: true,
      identifierFormat: null,
      acceptedClockSkewMs: 60_000,
      // Only answers to a login that started here, and each one once.
      validateInResponseTo: ValidateInResponseTo.always,
      requestIdExpirationPeriodMs: HOUR,
      cacheProvider: this.requests,
    });
  }

  /** In the database, so that the answer may arrive at another server than the one that asked. */
  private readonly requests: CacheProvider = {
    saveAsync: async (id, value) => {
      await this.prisma.ssoRequest.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - HOUR) } } });
      const { createdAt } = await this.prisma.ssoRequest.create({ data: { id, value } });
      return { value, createdAt: createdAt.getTime() };
    },
    getAsync: async (id) => {
      const createdAt = { gt: new Date(Date.now() - HOUR) };
      return (await this.prisma.ssoRequest.findFirst({ where: { id, createdAt } }))?.value ?? null;
    },
    // Of two copies of an answer at the same moment, only the one that deletes the request gets in.
    consumeAsync: async (id) => {
      const value = await this.requests.getAsync(id);
      return (await this.requests.removeAsync(id)) && value;
    },
    removeAsync: async (id) => {
      if (!id) return null;
      const { count } = await this.prisma.ssoRequest.deleteMany({ where: { id } });
      return count > 0 ? id : null;
    },
  };
}
