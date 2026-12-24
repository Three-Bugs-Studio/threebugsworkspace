import { Body, Controller, Get, HttpCode, HttpStatus, Post, RawBodyRequest, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Request } from 'express';
import { JwtPayload, TenantContext, UserRole } from '@threebugs/types';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { AllowSuspended } from './allow-suspended.decorator';
import { BillingService } from './billing.service';
import { CheckoutDto, CouponDto } from './dto/coupon.dto';

@ApiTags('Billing')
@ApiBearerAuth()
@AllowSuspended()
@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Show the subscription, the seats and the daily seat reports' })
  async getBilling(@Tenant() tenant: TenantContext) {
    return this.billing.get(tenant.organizationId);
  }

  @Get('invoices')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List the invoices, each with its PDF' })
  async listInvoices(@Tenant() tenant: TenantContext) {
    return this.billing.listInvoices(tenant.organizationId);
  }

  @Post('preview')
  @SkipAudit()
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Show the next amount, with a coupon if there is one' })
  async previewBilling(@CurrentUser() user: JwtPayload, @Body() dto: CheckoutDto) {
    return this.billing.preview(user, dto.coupon);
  }

  @Post('checkout')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Start a subscription on the page of Stripe' })
  async startCheckout(@CurrentUser() user: JwtPayload, @Body() dto: CheckoutDto) {
    return this.billing.checkout(user, dto.coupon);
  }

  @Post('portal')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Open the payment settings on the page of Stripe' })
  async openPortal(@CurrentUser() user: JwtPayload) {
    return this.billing.portal(user);
  }

  @Post('coupon')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Use a coupon for the running subscription' })
  async addCoupon(@CurrentUser() user: JwtPayload, @Body() dto: CouponDto) {
    await this.billing.addCoupon(user, dto.coupon);
  }

  @Public()
  @SkipAudit()
  @SkipThrottle()
  @Post('webhook')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Receive a signed event from Stripe' })
  async receiveStripe(@Req() request: RawBodyRequest<Request>) {
    await this.billing.receive(request.rawBody ?? Buffer.alloc(0), String(request.headers['stripe-signature']));
  }
}
