import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CreateTicketInput, TicketFilter, TicketStatus, UpdateTicketInput } from '@threebugs/types';

export class TicketMessageBodyDto {
  @ApiProperty({ description: 'Markdown' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  body: string;
}

export class CreateTicketDto extends TicketMessageBodyDto implements CreateTicketInput {
  @ApiProperty({ example: 'The booking form does not send' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  subject: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({ example: '1440x900', description: 'Size of the browser window' })
  @IsOptional()
  @Matches(/^\d{1,5}x\d{1,5}$/)
  viewport?: string;
}

export class UpdateTicketDto implements UpdateTicketInput {
  @ApiPropertyOptional({ enum: TicketStatus })
  @ValidateIf((dto) => dto.status !== undefined)
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @ApiPropertyOptional({ nullable: true, description: 'Someone on the team, or null for nobody' })
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;
}

export class TicketFilterDto implements TicketFilter {
  @ApiPropertyOptional({ enum: TicketStatus })
  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assigneeId?: string;
}
