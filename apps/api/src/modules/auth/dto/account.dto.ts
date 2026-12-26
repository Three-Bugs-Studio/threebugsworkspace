import { NotificationType, UpdateProfileInput } from '@threebugs/types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsTimeZone,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateProfileDto implements UpdateProfileInput {
  @ApiPropertyOptional()
  @ValidateIf((dto) => dto.name !== undefined)
  @IsString()
  @Matches(/\S/, { message: 'name should not be empty' })
  @MaxLength(100)
  name?: string;

  // shortcut: small pictures live in the user row, so no file storage is needed. Move them there for bigger ones.
  @ApiPropertyOptional({ nullable: true, description: 'A small JPEG as a data URL, or null for no picture' })
  @IsOptional()
  @MaxLength(40_000)
  @Matches(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/, { message: 'The picture must be a small JPEG' })
  avatarUrl?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Asia/Ho_Chi_Minh', description: 'null uses the one of the studio' })
  @IsOptional()
  @IsTimeZone()
  timezone?: string | null;

  @ApiPropertyOptional({ enum: NotificationType, isArray: true, description: 'Kinds that stay out of the bell' })
  @ValidateIf((dto) => dto.mutedNotifications !== undefined)
  @IsEnum(NotificationType, { each: true })
  @ArrayUnique()
  mutedNotifications?: NotificationType[];

  @ApiPropertyOptional({ enum: NotificationType, isArray: true, description: 'Kinds that are also sent by email' })
  @ValidateIf((dto) => dto.emailNotifications !== undefined)
  @IsEnum(NotificationType, { each: true })
  @ArrayUnique()
  emailNotifications?: NotificationType[];

  @ApiPropertyOptional({ description: 'One email a day with the own tasks that are due' })
  @ValidateIf((dto) => dto.dueReminders !== undefined)
  @IsBoolean()
  dueReminders?: boolean;
}

export class ForgotPasswordDto {
  @ApiProperty()
  @IsEmail()
  email: string;
}

export class ChangeEmailDto extends ForgotPasswordDto {
  @ApiPropertyOptional({ description: 'Required when the account has a password' })
  @IsOptional()
  @IsString()
  password?: string;
}

export class AccountTokenDto {
  @ApiProperty({ description: 'The token from the link in the email' })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class ResetPasswordDto extends AccountTokenDto {
  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(200)
  password: string;
}
