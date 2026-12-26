import { ApiPropertyOptional } from '@nestjs/swagger';
import { ConfirmPersonInput } from '@threebugs/types';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/** What somebody enters before something that cannot be undone. */
export class ConfirmPersonDto implements ConfirmPersonInput {
  @ApiPropertyOptional({ description: 'Required when the account has a password' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  password?: string;

  @ApiPropertyOptional({ description: 'The address of the account. Required when it has no password' })
  @IsOptional()
  @IsString()
  @MaxLength(320)
  email?: string;
}
