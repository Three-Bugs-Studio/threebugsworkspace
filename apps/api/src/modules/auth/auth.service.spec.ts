import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { LoginLogService } from '../audit';
import { AuthService } from './auth.service';
import { TwoFactorService } from './two-factor.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { UserRole } from '@threebugs/types';

const visit = { ip: '127.0.0.1', method: 'GET', originalUrl: '/auth/google/callback' };

describe('AuthService', () => {
  let service: AuthService;
  let prismaService: any;
  let jwtService: any;

  beforeEach(async () => {
    prismaService = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      organization: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
      ssoConnection: { findUnique: jest.fn() },
      refreshToken: {
        create: jest.fn(),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    prismaService.$transaction = jest.fn((run) => run(prismaService));

    jwtService = {
      sign: jest.fn().mockReturnValue('mock-token'),
      verify: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaService },
        { provide: JwtService, useValue: jwtService },
        { provide: TwoFactorService, useValue: {} },
        { provide: LoginLogService, useValue: { succeeded: jest.fn(), failed: jest.fn() } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('loginWithProvider', () => {
    const profile = { provider: 'google', providerId: 'g-1', email: 'Owner@example.com', name: 'Owner' };

    it('should refuse to join an account whose email was never verified', async () => {
      prismaService.user.findUnique.mockResolvedValue({ id: 'squatter', emailVerifiedAt: null, providerId: null });

      await expect(service.loginWithProvider(profile, 'Google', visit)).rejects.toThrow('already exists');
      expect(prismaService.user.update).not.toHaveBeenCalled();
    });

    it('should link an account whose email was verified', async () => {
      const user = { id: 'u-1', emailVerifiedAt: new Date(), providerId: null };
      prismaService.user.findUnique.mockResolvedValue(user);
      prismaService.user.update.mockResolvedValue({ ...user, providerId: 'g-1' });

      const result = await service.loginWithProvider(profile, 'Google', visit);
      expect(result).toMatchObject({ user: { id: 'u-1' } });
    });
  });

  describe('register', () => {
    it('should throw ConflictException if email already exists', async () => {
      prismaService.user.findUnique.mockResolvedValue({ id: '1', email: 'test@example.com' });
      await expect(
        service.register({
          email: 'test@example.com',
          password: 'password123',
          name: 'Test User',
        }),
      ).rejects.toThrow();
    });

    it('should successfully register a new user and return tokens', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      prismaService.organization.create.mockResolvedValue({
        id: 'org-1',
        name: 'Test Organization',
        slug: 'org-1',
        workspaces: [{ id: 'ws-1', name: 'Default Workspace', slug: 'ws-1' }],
      });
      prismaService.user.create.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
        name: 'Test User',
        role: UserRole.OWNER,
        organizationId: 'org-1',
        workspaceId: 'ws-1',
        createdAt: new Date(),
      });
      prismaService.refreshToken.create.mockResolvedValue({ id: 'rt-1' });

      const result = await service.register({
        email: 'test@example.com',
        password: 'password123',
        name: 'Test User',
      });

      expect(result.accessToken).toBe('mock-token');
      expect(result).toMatchObject({ user: { email: 'test@example.com' } });
    });
  });
});
