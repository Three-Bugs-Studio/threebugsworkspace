import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsFQDN, IsIn, ValidateIf } from 'class-validator';
import { SESSION_DAYS, SessionDays, StudioPoliciesDto } from '@threebugs/types';

const MAX_DOMAINS = 20;

/** Trimmed, in small letters, and each one once. What is not a list of texts is refused by the checks below. */
const tidy = (value: unknown) =>
  Array.isArray(value)
    ? [...new Set(value.map((domain) => (typeof domain === 'string' ? domain.trim().toLowerCase() : domain)))]
    : value;

export class SavePoliciesDto implements StudioPoliciesDto {
  @ApiProperty({ enum: SESSION_DAYS, nullable: true, description: 'null: no limit' })
  @ValidateIf((dto) => dto.sessionDays !== null)
  @IsIn(SESSION_DAYS)
  sessionDays: SessionDays | null;

  @ApiProperty({ example: ['studio.com'], description: 'Empty: any address can join the team' })
  @Transform(({ value }) => tidy(value))
  @IsArray()
  @ArrayMaxSize(MAX_DOMAINS)
  @IsFQDN({}, { each: true, message: 'Write a domain like studio.com, without the @' })
  emailDomains: string[];
}
