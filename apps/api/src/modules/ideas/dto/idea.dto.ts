import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IdeaStatus } from '@threebugs/types';

export class CreateIdeaDto {
  @ApiProperty({ example: 'Pay for a booking online' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}

export class UpdateIdeaDto {
  @ApiProperty({ enum: IdeaStatus })
  @IsEnum(IdeaStatus)
  status: IdeaStatus;
}
