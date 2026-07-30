import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum } from 'class-validator';
import { ProjectStatus } from '@threebugs/types';

export class UpdateProjectDto {
  @ApiPropertyOptional({ description: 'Updated name of the project' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ description: 'Updated description of the project' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ enum: ProjectStatus, description: 'Updated status of the project' })
  @IsEnum(ProjectStatus)
  @IsOptional()
  status?: ProjectStatus;
}
