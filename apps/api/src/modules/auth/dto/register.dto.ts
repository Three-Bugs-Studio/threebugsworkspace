import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com', description: 'User email address' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'SecurePassword123!', description: 'User password (min 6 chars)' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: 'John Doe', description: 'User full name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'acme-inc', description: 'Initial organization slug or ID' })
  @IsString()
  @IsOptional()
  organizationSlug?: string;

  @ApiPropertyOptional({ example: 'main-workspace', description: 'Initial workspace slug or ID' })
  @IsString()
  @IsOptional()
  workspaceSlug?: string;
}
