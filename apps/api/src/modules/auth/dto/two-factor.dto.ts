import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class TwoFactorCodeDto {
  @ApiProperty({ example: '123456', description: 'A code from the app, or a recovery code' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code: string;
}
