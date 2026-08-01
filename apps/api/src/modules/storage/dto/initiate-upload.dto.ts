import { IsString, IsNotEmpty, IsNumber, IsOptional, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InitiateUploadDto {
  @ApiProperty({ example: 'document.pdf', description: 'Original name of uploaded file' })
  @IsString()
  @IsNotEmpty()
  filename: string;

  @ApiProperty({ example: 'application/pdf', description: 'MIME type of file' })
  @IsString()
  @IsNotEmpty()
  mimeType: string;

  @ApiProperty({ example: 10485760, description: 'File size in bytes (max 50MB)' })
  @IsNumber()
  @Min(1)
  @Max(52428800) // 50MB
  sizeBytes: number;

  @ApiPropertyOptional({ description: 'Associated workspace ID' })
  @IsOptional()
  @IsString()
  workspaceId?: string;

  @ApiPropertyOptional({ description: 'Associated project ID' })
  @IsOptional()
  @IsString()
  projectId?: string;
}
