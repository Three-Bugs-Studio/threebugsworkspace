import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class SaveConnectionDto {
  @ApiPropertyOptional({ description: 'Empty: keeps the old one, or makes a new one' })
  @IsOptional()
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  secret?: string;

  @ApiPropertyOptional({ example: 'studio/website' })
  @IsOptional()
  @Matches(/^[\w.-]{1,100}\/[\w.-]{1,100}$/, { message: 'Write the repository like studio/website' })
  repository?: string;

  @ApiPropertyOptional({ description: 'GitHub token that may write issue comments. Empty: keeps the old one.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  token?: string;
}
