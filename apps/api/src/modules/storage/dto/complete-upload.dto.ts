import { IsString, IsNotEmpty, IsNumber, IsArray, ValidateNested, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UploadPartTagDto {
  @ApiProperty({ example: 1, description: 'Chunk part number' })
  @IsNumber()
  @Min(1)
  partNumber: number;

  @ApiProperty({ example: '"e1234567890"', description: 'ETag header returned by S3 upload part' })
  @IsString()
  @IsNotEmpty()
  etag: string;
}

export class CompleteUploadDto {
  @ApiProperty({ description: 'Cloudflare R2 Object Storage key' })
  @IsString()
  @IsNotEmpty()
  fileKey: string;

  @ApiProperty({ description: 'Multipart upload ID' })
  @IsString()
  @IsNotEmpty()
  uploadId: string;

  @ApiProperty({ type: [UploadPartTagDto], description: 'List of part numbers and ETags' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UploadPartTagDto)
  parts: UploadPartTagDto[];

  @ApiProperty({ example: 'report.pdf', description: 'Original filename' })
  @IsString()
  @IsNotEmpty()
  filename: string;

  @ApiProperty({ example: 'application/pdf', description: 'MIME type' })
  @IsString()
  @IsNotEmpty()
  mimeType: string;

  @ApiProperty({ example: 10485760, description: 'Total size in bytes' })
  @IsNumber()
  @Min(1)
  sizeBytes: number;

  @ApiPropertyOptional({ description: 'Workspace ID' })
  @IsOptional()
  @IsString()
  workspaceId?: string;

  @ApiPropertyOptional({ description: 'Project ID' })
  @IsOptional()
  @IsString()
  projectId?: string;
}
