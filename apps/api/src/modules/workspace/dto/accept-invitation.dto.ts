import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AcceptInvitationDto {
  @ApiProperty({ description: 'Secure invitation token received via email/link' })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({ example: 'John Doe', description: 'Full name for new user registration' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'SecurePass123!', description: 'Password for new user account' })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  password: string;
}
