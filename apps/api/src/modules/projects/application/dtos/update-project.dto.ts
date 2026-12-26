import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ProjectStatus } from '@threebugs/types';

export class UpdateProjectDto {
  @ApiPropertyOptional({ description: 'Updated name of the project' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsOptional()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ description: 'Updated description of the project' })
  @IsString()
  @IsOptional()
  @MaxLength(10_000)
  description?: string;

  @ApiPropertyOptional({ enum: ProjectStatus, description: 'Updated status of the project' })
  @IsEnum(ProjectStatus)
  @IsOptional()
  status?: ProjectStatus;
}
