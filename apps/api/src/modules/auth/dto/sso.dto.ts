import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsString, IsUrl, Length, Max, MaxLength, Min } from 'class-validator';
import { SsoInput } from '@threebugs/types';

export class SaveSsoDto implements SsoInput {
  @ApiProperty({ example: 'https://login.example.com/saml' })
  @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: false })
  @MaxLength(2000)
  entryPoint!: string;

  @ApiProperty({ description: 'The entity ID of the identity provider' })
  @IsString()
  @Length(1, 1000)
  issuer!: string;

  @ApiProperty({ description: 'The X.509 certificate of the identity provider' })
  @IsString()
  @Length(1, 10_000)
  certificate!: string;

  @ApiProperty({ example: 'groups' })
  @IsString()
  @Length(1, 300)
  groupAttribute!: string;

  @ApiProperty({ description: 'Empty: the directory makes nobody an admin' })
  @IsString()
  @MaxLength(300)
  adminGroup!: string;

  @ApiProperty({ description: 'Empty: everyone in the directory may join' })
  @IsString()
  @MaxLength(300)
  memberGroup!: string;

  @ApiProperty({ description: 'After this time people log in again' })
  @IsInt()
  @Min(1)
  @Max(168)
  sessionHours!: number;

  @ApiProperty({ description: 'Closes the other ways to log in for everyone on the team except owners' })
  @IsBoolean()
  isRequired!: boolean;
}
