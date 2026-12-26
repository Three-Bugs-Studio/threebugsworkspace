import { Injectable, Logger, BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';
import { Prisma } from '@threebugs/database';
import { JobsService } from '../../core/jobs';
import { PrismaService } from '../../core/prisma/prisma.service';

const DELETE_FILE = 'delete-file';

/** Keeps the pictures of tickets in Cloudflare R2. */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
  ) {
    jobs.define<string>(DELETE_FILE, (fileKey) => this.deleteFile(fileKey));
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID', 'placeholder_account');
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID', 'placeholder_key');
    const secretAccessKey = this.configService.get<string>('R2_SECRET_ACCESS_KEY', 'placeholder_secret');
    const endpoint = this.configService.get<string>('R2_ENDPOINT') || `https://${accountId}.r2.cloudflarestorage.com`;

    this.bucketName = this.configService.get<string>('R2_BUCKET_NAME', 'three-bugs-attachments');

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: {
        accessKeyId,
        secretAccessKey,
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
        // Pictures are never public. The column goes away with the next clean-up of the database.
        publicUrl: '',
      },
    });
  }

  /** The files go after the change is saved, one job for each. */
  async saveForDeletion(db: Prisma.TransactionClient, fileKeys: string[]): Promise<void> {
    await this.jobs.save(db, DELETE_FILE, fileKeys);
  }

  private async deleteFile(fileKey: string): Promise<void> {
    await this.s3Client.send(new DeleteObjectCommand({ Bucket: this.bucketName, Key: fileKey }));
  }

  /** A link that opens the file for an hour. Whoever asks must already have checked that the person may see it. */
  async getDownloadUrl(attachmentId: string, organizationId: string): Promise<string> {
    const attachment = await this.prisma.attachment.findFirst({ where: { id: attachmentId, organizationId } });
    if (!attachment) {
      throw new NotFoundException('Picture not found');
    }
    const command = new GetObjectCommand({ Bucket: this.bucketName, Key: attachment.fileKey });
    return getSignedUrl(this.s3Client, command, { expiresIn: 3600 });
  }
}
