import { Injectable, Logger, BadRequestException, NotFoundException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../core/prisma/prisma.service';
import { visibleProjects } from '../../core/prisma/visible-projects';
import { InitiateUploadDto, CompleteUploadDto } from './dto';
import { ScanStatus, PresignedPartUrlDto, TenantContext } from '@threebugs/types';

const PROGRAMS = /\.(exe|dll|bat|cmd|sh|vbs|js|msi|com|scr|ps1)$/i;
const PROGRAM_TYPES = ['application/x-msdownload', 'application/x-sh'];

/** Goes by the name and type only. Nothing looks for viruses, so no file is called clean. */
function assertNoProgram({ filename, mimeType }: { filename: string; mimeType: string }) {
  if (PROGRAMS.test(filename) || PROGRAM_TYPES.includes(mimeType)) {
    throw new BadRequestException('Programs and scripts cannot be uploaded');
  }
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;
  private readonly publicDomain: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID', 'placeholder_account');
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID', 'placeholder_key');
    const secretAccessKey = this.configService.get<string>('R2_SECRET_ACCESS_KEY', 'placeholder_secret');
    const endpoint = this.configService.get<string>('R2_ENDPOINT') || `https://${accountId}.r2.cloudflarestorage.com`;

    this.bucketName = this.configService.get<string>('R2_BUCKET_NAME', 'three-bugs-attachments');
    this.publicDomain = this.configService.get<string>('R2_PUBLIC_DOMAIN', 'https://pub-threebugs.r2.dev');

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  /**
   * Initiates Cloudflare R2 multipart upload session
   */
  async initiateMultipartUpload(orgId: string, uploaderId: string, dto: InitiateUploadDto) {
    assertNoProgram(dto);
    const sanitizedFilename = dto.filename.replace(/[^a-zA-Z0-9.-]/g, '_');
    const fileKey = `${orgId}/${new Date().getFullYear()}/${new Date().getMonth() + 1}/${randomUUID()}-${sanitizedFilename}`;

    try {
      const command = new CreateMultipartUploadCommand({
        Bucket: this.bucketName,
        Key: fileKey,
        ContentType: dto.mimeType,
      });

      const response = await this.s3Client.send(command);

      return {
        uploadId: response.UploadId,
        fileKey,
        bucket: this.bucketName,
      };
    } catch (err: any) {
      this.logger.error(`Failed to initiate Cloudflare R2 multipart upload: ${err.message}`);
      throw new BadRequestException(`Cloudflare R2 storage error: ${err.message}`);
    }
  }

  /**
   * Generates presigned URLs for uploading multipart chunk parts
   */
  async getPresignedPartUrls(orgId: string, fileKey: string, uploadId: string, partsCount: number): Promise<PresignedPartUrlDto[]> {
    this.assertOwnFileKey(orgId, fileKey);
    const urls: PresignedPartUrlDto[] = [];

    for (let partNumber = 1; partNumber <= partsCount; partNumber++) {
      const command = new UploadPartCommand({
        Bucket: this.bucketName,
        Key: fileKey,
        UploadId: uploadId,
        PartNumber: partNumber,
      });

      const url = await getSignedUrl(this.s3Client, command, { expiresIn: 900 }); // 15 mins
      urls.push({ partNumber, url });
    }

    return urls;
  }

  /**
   * Completes Cloudflare R2 multipart upload and saves attachment metadata
   */
  async completeMultipartUpload(orgId: string, uploaderId: string, dto: CompleteUploadDto) {
    this.assertOwnFileKey(orgId, dto.fileKey);
    assertNoProgram(dto);
    try {
      const command = new CompleteMultipartUploadCommand({
        Bucket: this.bucketName,
        Key: dto.fileKey,
        UploadId: dto.uploadId,
        MultipartUpload: {
          Parts: dto.parts.map((p) => ({
            PartNumber: p.partNumber,
            ETag: p.etag,
          })),
        },
      });

      await this.s3Client.send(command);
    } catch (err: any) {
      this.logger.error(`Failed to complete R2 multipart upload for key ${dto.fileKey}: ${err.message}`);
      throw new BadRequestException(`Failed to complete multipart upload: ${err.message}`);
    }

    const publicUrl = `${this.publicDomain}/${dto.fileKey}`;

    return this.prisma.attachment.create({
      data: {
        organizationId: orgId,
        workspaceId: dto.workspaceId || null,
        projectId: dto.projectId || null,
        uploaderId,
        filename: dto.filename,
        fileKey: dto.fileKey,
        mimeType: dto.mimeType,
        sizeBytes: dto.sizeBytes,
        publicUrl,
      },
    });
  }

  /** Stores a small JPEG that came through the API. Belongs to no project, so only its owner feature shows it. */
  async storeJpeg(orgId: string, uploaderId: string, filename: string, image: Buffer) {
    if (image.subarray(0, 3).toString('hex') !== 'ffd8ff') {
      throw new BadRequestException('The picture must be a JPEG');
    }
    if (!this.configService.get('R2_ACCESS_KEY_ID')) {
      throw new ServiceUnavailableException('Pictures cannot be saved, because file storage is not set up');
    }
    const fileKey = `${orgId}/screenshots/${randomUUID()}.jpg`;
    const mimeType = 'image/jpeg';
    try {
      await this.s3Client.send(
        new PutObjectCommand({ Bucket: this.bucketName, Key: fileKey, Body: image, ContentType: mimeType }),
      );
    } catch (err: any) {
      this.logger.error(`Failed to store ${fileKey}: ${err.message}`);
      throw new ServiceUnavailableException('The picture could not be saved. Please try again.');
    }
    return this.prisma.attachment.create({
      data: {
        organizationId: orgId,
        uploaderId,
        filename,
        fileKey,
        mimeType,
        sizeBytes: image.length,
        publicUrl: `${this.publicDomain}/${fileKey}`,
      },
    });
  }

  /**
   * Retrieves attachment metadata and generates presigned download URL
   */
  async getAttachment(attachmentId: string, tenant: TenantContext) {
    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
    });

    if (!attachment || attachment.organizationId !== tenant.organizationId) {
      throw new NotFoundException('Attachment not found');
    }
    // A client may only open files of a project shared with them.
    if (
      tenant.clientId &&
      !(await this.prisma.project.count({ where: { id: attachment.projectId ?? '', ...visibleProjects(tenant) } }))
    ) {
      throw new NotFoundException('Attachment not found');
    }

    if (attachment.scanStatus === ScanStatus.INFECTED) {
      throw new ForbiddenException('Access denied: Attachment flagged as INFECTED with malware');
    }

    const getCommand = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: attachment.fileKey,
    });

    const presignedDownloadUrl = await getSignedUrl(this.s3Client, getCommand, { expiresIn: 3600 }); // 1 hour

    return {
      ...attachment,
      presignedDownloadUrl,
    };
  }

  /**
   * Deletes object from Cloudflare R2 and removes record from database
   */
  async deleteAttachment(attachmentId: string, orgId: string) {
    const attachment = await this.prisma.attachment.findUnique({
      where: { id: attachmentId },
    });

    if (!attachment || attachment.organizationId !== orgId) {
      throw new NotFoundException('Attachment not found');
    }

    await this.deleteFromR2(attachment.fileKey);

    await this.prisma.attachment.delete({
      where: { id: attachmentId },
    });

    return { message: 'Attachment deleted successfully' };
  }

  private assertOwnFileKey(orgId: string, fileKey: string) {
    if (!fileKey.startsWith(`${orgId}/`)) {
      throw new NotFoundException('Upload not found');
    }
  }

  private async deleteFromR2(fileKey: string) {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
      });
      await this.s3Client.send(command);
    } catch (err: any) {
      this.logger.error(`Failed to delete object ${fileKey} from R2: ${err.message}`);
    }
  }
}
