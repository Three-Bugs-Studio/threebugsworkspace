import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SaveSlackDto {
  /** Named like this so that the audit log leaves it out. */
  @ApiPropertyOptional({ description: 'Empty: try the saved address again' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  secretUrl?: string;
}
