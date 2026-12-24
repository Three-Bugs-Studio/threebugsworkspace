import { Controller, Post, Get, Delete, Body, Param, HttpStatus, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { StorageService } from './storage.service';
import { InitiateUploadDto, PresignPartsDto, CompleteUploadDto } from './dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { UserRole, JwtPayload, TenantContext } from '@threebugs/types';

@ApiTags('Storage & Attachments')
@ApiBearerAuth()
@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('multipart/initiate')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Initiate Cloudflare R2 multipart upload session' })
  async initiateMultipartUpload(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Body() dto: InitiateUploadDto,
  ) {
    return this.storageService.initiateMultipartUpload(tenant.organizationId, user.sub, dto);
  }

  @Post('multipart/presign-parts')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate presigned URLs for multipart chunk parts' })
  async getPresignedPartUrls(@Tenant() tenant: TenantContext, @Body() dto: PresignPartsDto) {
    return this.storageService.getPresignedPartUrls(tenant.organizationId, dto.fileKey, dto.uploadId, dto.partsCount);
  }

  @Post('multipart/complete')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Complete multipart upload and register attachment' })
  async completeMultipartUpload(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Body() dto: CompleteUploadDto,
  ) {
    return this.storageService.completeMultipartUpload(tenant.organizationId, user.sub, dto);
  }

  @Get('attachments/:id')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER, UserRole.CLIENT)
  @ApiOperation({ summary: 'Get attachment metadata and presigned download URL' })
  async getAttachment(
    @Tenant() tenant: TenantContext,
    @Param('id') attachmentId: string,
  ) {
    return this.storageService.getAttachment(attachmentId, tenant.organizationId);
  }

  @Delete('attachments/:id')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @ApiOperation({ summary: 'Delete attachment and purge from Cloudflare R2' })
  async deleteAttachment(
    @Tenant() tenant: TenantContext,
    @Param('id') attachmentId: string,
  ) {
    return this.storageService.deleteAttachment(attachmentId, tenant.organizationId);
  }
}
