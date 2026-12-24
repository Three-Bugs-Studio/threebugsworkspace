import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class JoinOrganizationDto {
  @ApiProperty({ description: 'Secure invitation token received via email' })
  @IsString()
  @IsNotEmpty()
  token: string;
}
