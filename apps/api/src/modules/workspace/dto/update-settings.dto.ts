import { IsIn, IsISO4217CurrencyCode, IsNotEmpty, IsOptional, IsString, IsTimeZone, MaxLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { LOCALES, OrganizationSettingsDto } from '@threebugs/types';

export class UpdateSettingsDto implements Partial<OrganizationSettingsDto> {
  @ApiPropertyOptional({ example: 'Acme Studio', description: 'Clients see it in invitations' })
  @ValidateIf((dto) => dto.name !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ enum: LOCALES })
  @ValidateIf((dto) => dto.locale !== undefined)
  @IsIn(LOCALES)
  locale?: string;

  @ApiPropertyOptional({ example: 'VND' })
  @ValidateIf((dto) => dto.currency !== undefined)
  @IsISO4217CurrencyCode()
  currency?: string;

  @ApiPropertyOptional({ nullable: true, description: 'null uses the time zone of each device' })
  @IsOptional()
  @IsTimeZone()
  timezone?: string | null;

  @ApiPropertyOptional({ enum: [0, 1], description: '0 is Sunday, 1 is Monday' })
  @ValidateIf((dto) => dto.weekStartsOn !== undefined)
  @IsIn([0, 1])
  weekStartsOn?: number;
}
