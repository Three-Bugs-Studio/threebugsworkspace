import { IsBoolean, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Frequency, RecurringTaskInput, TaskPriority } from '@threebugs/types';

export class CreateRecurringTaskDto implements RecurringTaskInput {
  @ApiProperty({ example: 'Send the weekly report' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @ApiPropertyOptional({ description: 'Someone on the team' })
  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @ApiPropertyOptional({ enum: TaskPriority, default: TaskPriority.MEDIUM })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiPropertyOptional({ description: 'Hide the tasks from clients' })
  @IsOptional()
  @IsBoolean()
  isInternal?: boolean;

  @ApiProperty({ enum: Frequency })
  @IsEnum(Frequency)
  frequency: Frequency;

  @ApiProperty({ example: '2026-01-31', description: 'The first day. It also decides the day of the week or month.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString()
  startOn: string;
}

export class UpdateRecurringTaskDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}
