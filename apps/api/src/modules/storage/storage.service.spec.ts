import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ScanStatus } from '@threebugs/types';

describe('StorageService', () => {
  let storageService: StorageService;
  let prismaService: any;
  let configService: any;

  beforeEach(async () => {
    prismaService = {
      attachment: {
        create: jest.fn(),
        findUnique: jest.fn(),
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
        { provide: PrismaService, useValue: prismaService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    storageService = module.get<StorageService>(StorageService);
  });

  it('should be defined', () => {
    expect(storageService).toBeDefined();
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

  it('should refuse programs, whatever their name in capitals or their key says', async () => {
    const upload = { fileKey: 'org-1/file.pdf', uploadId: 'u-1', parts: [], sizeBytes: 1 };
    const program = { filename: 'invoice.pdf.EXE', mimeType: 'application/pdf' };
    const script = { filename: 'notes.txt', mimeType: 'application/x-sh' };
    for (const file of [program, script]) {
      await expect(storageService.initiateMultipartUpload('org-1', 'user-1', { ...file, sizeBytes: 1 })).rejects.toThrow('Programs');
      await expect(storageService.completeMultipartUpload('org-1', 'user-1', { ...upload, ...file })).rejects.toThrow('Programs');
    }
    expect(prismaService.attachment.create).not.toHaveBeenCalled();
  });
});
