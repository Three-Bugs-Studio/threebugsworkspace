import { Test, TestingModule } from '@nestjs/testing';
import { InvitationService } from './invitation.service';
import { CustomDomainService } from './custom-domain.service';
import { AuthService } from '../auth/auth.service';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { UserRole } from '@threebugs/types';

describe('Workspace Services', () => {
  let invitationService: InvitationService;
  let customDomainService: CustomDomainService;
  let prismaService: any;
  let mailService: any;

  beforeEach(async () => {
    prismaService = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      organizationInvitation: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      customDomain: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    mailService = { send: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvitationService,
        CustomDomainService,
        { provide: PrismaService, useValue: prismaService },
        { provide: AuthService, useValue: {} },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    invitationService = module.get<InvitationService>(InvitationService);
    customDomainService = module.get<CustomDomainService>(CustomDomainService);
  });

  it('should be defined', () => {
    expect(invitationService).toBeDefined();
    expect(customDomainService).toBeDefined();
  });

  describe('createInvitation', () => {
    it('should create an organization member invitation record', async () => {
      prismaService.user.findFirst.mockResolvedValue(null);
      prismaService.organizationInvitation.create.mockResolvedValue({
        id: 'inv-1',
        email: 'member@company.com',
      });

      const result = await invitationService.createInvitation(
        'org-1',
        { sub: 'user-1', email: 'owner@company.com', role: UserRole.OWNER },
        { email: 'member@company.com', role: 'MEMBER' as any },
      );

      expect(result.id).toBe('inv-1');
      expect(prismaService.organizationInvitation.create).toHaveBeenCalled();
    });

    it('should not let an admin invite an owner', async () => {
      await expect(
        invitationService.createInvitation(
          'org-1',
          { sub: 'user-1', email: 'admin@company.com', role: UserRole.ADMIN },
          { email: 'friend@company.com', role: UserRole.OWNER },
        ),
      ).rejects.toThrow('Only an owner');
    });

    it('should remove the invitation when the email cannot be sent', async () => {
      prismaService.organizationInvitation.create.mockResolvedValue({ id: 'inv-1' });
      mailService.send.mockRejectedValue(new Error('smtp down'));

      await expect(
        invitationService.createInvitation(
          'org-1',
          { sub: 'user-1', email: 'owner@company.com', role: UserRole.OWNER },
          { email: 'member@company.com', role: UserRole.MEMBER },
        ),
      ).rejects.toThrow('could not be sent');
      expect(prismaService.organizationInvitation.delete).toHaveBeenCalledWith({ where: { id: 'inv-1' } });
    });
  });

  describe('createDomain', () => {
    it('should register a new custom domain', async () => {
      prismaService.customDomain.findUnique.mockResolvedValue(null);
      prismaService.customDomain.create.mockResolvedValue({
        id: 'dom-1',
        domain: 'app.acme.com',
        isVerified: false,
      });

      const result = await customDomainService.createDomain('org-1', {
        domain: 'app.acme.com',
      });

      expect(result.domain).toBe('app.acme.com');
    });
  });
});
