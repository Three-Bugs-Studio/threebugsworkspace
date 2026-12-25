import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsISO8601, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';

export class AnswerApprovalDto {
  @ApiProperty({ description: 'false asks for changes' })
  @IsBoolean()
  approved: boolean;

  @ApiPropertyOptional({ example: 'Please use the darker logo', description: 'Needed when asking for changes' })
  @ValidateIf(({ approved }) => !approved)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  comment?: string;

  @ApiProperty({ description: 'updatedAt of the task that the client saw' })
  @IsISO8601({ strict: true })
  updatedAt: string;
}
