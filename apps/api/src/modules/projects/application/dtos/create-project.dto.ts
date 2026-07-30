import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ description: 'Name of the project', example: 'Client Portal Redesign' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ description: 'Detailed description of the project' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Organization ID owner' })
  @IsUUID()
  @IsNotEmpty()
  organizationId: string;

  @ApiProperty({ description: 'Workspace ID container' })
  @IsUUID()
  @IsNotEmpty()
  workspaceId: string;
}
