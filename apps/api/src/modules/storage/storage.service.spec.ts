import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';
import { MalwareScannerService } from './malware-scanner.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ScanStatus } from '@threebugs/types';

describe('Storage & Malware Scanner Services', () => {
  let storageService: StorageService;
  let malwareScannerService: MalwareScannerService;
  let prismaService: any;
  let configService: any;

  beforeEach(async () => {
    prismaService = {
      attachment: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      project: { count: jest.fn() },
    };

    configService = {
      get: jest.fn((key: string, defaultValue?: any) => {
        if (key === 'R2_ACCOUNT_ID') return 'test-account-id';
        if (key === 'R2_ACCESS_KEY_ID') return 'test-access-key';
        if (key === 'R2_SECRET_ACCESS_KEY') return 'test-secret-key';
        if (key === 'R2_BUCKET_NAME') return 'three-bugs-attachments';
        if (key === 'R2_PUBLIC_DOMAIN') return 'https://pub-threebugs.r2.dev';
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        MalwareScannerService,
        { provide: PrismaService, useValue: prismaService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    storageService = module.get<StorageService>(StorageService);
    malwareScannerService = module.get<MalwareScannerService>(MalwareScannerService);
  });

  it('should be defined', () => {
    expect(storageService).toBeDefined();
    expect(malwareScannerService).toBeDefined();
  });

  it('should give a client only the files of a project shared with them', async () => {
    prismaService.attachment.findUnique.mockResolvedValue({
      id: 'att-1',
      organizationId: 'org-1',
      projectId: 'project-1',
      fileKey: 'org-1/file.pdf',
      scanStatus: ScanStatus.CLEAN,
    });
    const client = { organizationId: 'org-1', clientId: 'user-1' };

    prismaService.project.count.mockResolvedValue(0);
    await expect(storageService.getAttachment('att-1', client)).rejects.toThrow('not found');
    prismaService.project.count.mockResolvedValue(1);
    await expect(storageService.getAttachment('att-1', client)).resolves.toMatchObject({ id: 'att-1' });
    expect(prismaService.project.count).toHaveBeenCalledWith({
      where: { id: 'project-1', organizationId: 'org-1', clients: { some: { userId: 'user-1' } } },
    });
  });

  describe('MalwareScannerService', () => {
    it('should flag dangerous executable extensions as INFECTED', async () => {
      prismaService.attachment.findUnique.mockResolvedValue({
        id: 'att-1',
        filename: 'malware_script.exe',
        fileKey: 'org-1/2026/8/malware_script.exe',
        mimeType: 'application/octet-stream',
      });

      prismaService.attachment.update.mockImplementation((args: any) => ({
        id: 'att-1',
        scanStatus: args.data.scanStatus,
        scanResult: args.data.scanResult,
      }));

      const mockDeleteR2 = jest.fn().mockResolvedValue(undefined);

      const status = await malwareScannerService.scanAttachment('att-1', mockDeleteR2);

      expect(status).toBe(ScanStatus.INFECTED);
      expect(mockDeleteR2).toHaveBeenCalledWith('org-1/2026/8/malware_script.exe');
    });

    it('should mark clean document files as CLEAN', async () => {
      prismaService.attachment.findUnique.mockResolvedValue({
        id: 'att-2',
        filename: 'design_spec.pdf',
        fileKey: 'org-1/2026/8/design_spec.pdf',
        mimeType: 'application/pdf',
      });

      prismaService.attachment.update.mockImplementation((args: any) => ({
        id: 'att-2',
        scanStatus: args.data.scanStatus,
      }));

      const status = await malwareScannerService.scanAttachment('att-2');

      expect(status).toBe(ScanStatus.CLEAN);
    });
  });
});
