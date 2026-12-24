import { ArrayUnique, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@threebugs/types';

export class CreateInvitationDto {
  @ApiProperty({ example: 'member@company.com', description: 'Email address of invitee' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.MEMBER, description: 'Role assigned upon joining' })
  @IsEnum(UserRole)
  @IsNotEmpty()
  role: UserRole;

  @ApiPropertyOptional({ type: [String], description: 'For clients: the projects they may see' })
  @IsUUID(undefined, { each: true })
  @ArrayUnique()
  @IsOptional()
  projectIds?: string[];
}
