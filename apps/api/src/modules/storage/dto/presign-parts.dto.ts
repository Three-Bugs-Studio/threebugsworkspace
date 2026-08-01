import { IsString, IsNotEmpty, IsNumber, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PresignPartsDto {
  @ApiProperty({ description: 'Cloudflare R2 Object Storage key' })
  @IsString()
  @IsNotEmpty()
  fileKey: string;

  @ApiProperty({ description: 'Multipart upload ID returned from initiation' })
  @IsString()
  @IsNotEmpty()
  uploadId: string;

  @ApiProperty({ example: 5, description: 'Total number of chunk parts to generate presigned URLs for' })
  @IsNumber()
  @Min(1)
  partsCount: number;
}
