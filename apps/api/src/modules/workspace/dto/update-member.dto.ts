import { ArrayUnique, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@threebugs/types';

export class UpdateMemberDto {
  @ApiProperty({ enum: UserRole })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiPropertyOptional({ type: [String], description: 'For clients: every project they may see' })
  @IsUUID(undefined, { each: true })
  @ArrayUnique()
  @IsOptional()
  projectIds?: string[];
}
