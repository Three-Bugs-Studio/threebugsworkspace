import { IsEnum, IsNumber, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TaskStatus } from '@threebugs/types';

export class MoveTaskDto {
  @ApiProperty({ enum: TaskStatus, example: TaskStatus.IN_PROGRESS, description: 'New status column' })
  @IsEnum(TaskStatus)
  @IsNotEmpty()
  targetStatus: TaskStatus;

  @ApiProperty({ example: 1024, description: 'Calculated floating point index position within target column' })
  @IsNumber()
  @IsNotEmpty()
  targetPosition: number;
}
