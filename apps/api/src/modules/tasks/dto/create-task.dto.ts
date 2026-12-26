import { ArrayUnique, IsBoolean, IsUUID, IsString, IsNotEmpty, IsEnum, IsOptional, IsArray, IsDateString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TaskStatus, TaskPriority } from '@threebugs/types';

export class CreateTaskDto {
  @ApiProperty({ example: 'Implement Authentication Middleware', description: 'Title of the task' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ example: 'Secure REST endpoints using JWT cookies', description: 'Detailed description' })
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  description?: string;

  @ApiPropertyOptional({ enum: TaskStatus, default: TaskStatus.TODO })
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @ApiPropertyOptional({ enum: TaskPriority, default: TaskPriority.MEDIUM })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiPropertyOptional({ description: 'ID of assigned user' })
  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @ApiPropertyOptional({ description: 'Hide the task from clients' })
  @IsOptional()
  @IsBoolean()
  isInternal?: boolean;

  @ApiPropertyOptional({ type: [String], description: 'Every label of the task' })
  @IsOptional()
  @IsUUID(undefined, { each: true })
  @ArrayUnique()
  labelIds?: string[];

  @ApiPropertyOptional({ example: '2026-08-10', description: 'First day on the timeline' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-08-15T00:00:00.000Z', description: 'Task due date' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ type: [String], description: 'List of antecedent task IDs that this task depends on' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dependsOnTaskIds?: string[];
}
