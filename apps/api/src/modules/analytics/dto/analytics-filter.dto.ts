import { IsDateString, IsOptional, IsUUID, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AnalyticsFilter } from '@threebugs/types';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class AnalyticsFilterDto implements AnalyticsFilter {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  memberId?: string;

  @ApiProperty({ example: '2026-01-01' })
  @Matches(DAY)
  @IsDateString()
  from: string;

  @ApiProperty({ example: '2026-01-31' })
  @Matches(DAY)
  @IsDateString()
  to: string;
}
