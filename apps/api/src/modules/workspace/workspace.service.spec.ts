import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { InvitationService } from './invitation.service';
import { CustomDomainService } from './custom-domain.service';
import { PrismaService } from '../../core/prisma/prisma.service';

describe('Workspace Services', () => {
  let invitationService: InvitationService;
  let customDomainService: CustomDomainService;
  let prismaService: any;
  let jwtService: any;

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

    jwtService = {
      sign: jest.fn().mockReturnValue('mock-token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvitationService,
        CustomDomainService,
        { provide: PrismaService, useValue: prismaService },
        { provide: JwtService, useValue: jwtService },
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
        token: 'mock-token-123',
      });

      const result = await invitationService.createInvitation(
        'org-1',
        'user-1',
        { email: 'member@company.com', role: 'MEMBER' as any },
      );

      expect(result.id).toBe('inv-1');
      expect(prismaService.organizationInvitation.create).toHaveBeenCalled();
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
