import { IsHexColor, IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class CreateLabelDto {
  @ApiProperty({ example: 'Design' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  name: string;

  @ApiProperty({ example: '#ff6a00' })
  @IsHexColor()
  @Length(7, 7)
  color: string;
}
