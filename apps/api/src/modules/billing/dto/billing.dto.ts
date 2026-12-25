import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { PAID_PLANS, PaidPlan, Plan } from '@threebugs/types';

export class ChangePlanDto {
  @ApiProperty({ enum: PAID_PLANS, example: Plan.STARTER })
  @IsIn(PAID_PLANS)
  plan!: PaidPlan;
}

export class PlanChoiceDto extends ChangePlanDto {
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
