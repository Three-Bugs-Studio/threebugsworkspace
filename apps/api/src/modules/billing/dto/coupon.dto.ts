import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

export class CheckoutDto {
  @ApiPropertyOptional({ example: 'WELCOME20' })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  coupon?: string;
}

export class CouponDto {
  @ApiProperty({ example: 'WELCOME20' })
  @IsString()
  @Length(1, 100)
  coupon!: string;
}
