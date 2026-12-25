import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Put, RawBodyRequest, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Request } from 'express';
import { JwtPayload, TenantContext, UserRole } from '@threebugs/types';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { CurrentUser, Public, Roles } from '../auth/decorators';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { CustomersService } from './customers.service';
import { ChangePlanDto, CouponDto, PlanChoiceDto } from './dto/billing.dto';
import { InvoicesService } from './invoices.service';
import { SubscriptionStateService } from './subscription-state.service';
import { SubscriptionService } from './subscription.service';

/** The plan, the payments and the coupons of a studio. Only owners and admins see them. */
@ApiTags('Billing')
@ApiBearerAuth()
@Controller('billing')
export class BillingController {
  constructor(
    private readonly subscription: SubscriptionService,
    private readonly customers: CustomersService,
    private readonly invoices: InvoicesService,
    private readonly state: SubscriptionStateService,
  ) {}

  @Get()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Show the plan and how much of it is used' })
  async getBilling(@Tenant() tenant: TenantContext) {
    return this.subscription.get(tenant.organizationId);
  }

  @Get('invoices')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List the invoices' })
  async listInvoices(@Tenant() tenant: TenantContext) {
    return this.invoices.list(tenant.organizationId);
  }

  @Get('invoices/:id/pdf')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get the address of the PDF of an invoice' })
  async getInvoicePdf(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.invoices.getPdf(tenant.organizationId, id);
  }

  @Post('preview')
  @SkipAudit()
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Show what a plan costs, with a coupon if there is one' })
  async previewBilling(@CurrentUser() user: JwtPayload, @Body() dto: PlanChoiceDto) {
    return this.subscription.preview(user, dto);
  }

  @Post('checkout')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Start a subscription and get the address of the payment page' })
  async startCheckout(@CurrentUser() user: JwtPayload, @Body() dto: PlanChoiceDto) {
    return this.subscription.checkout(user, dto);
  }

  @Put('plan')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Move the running subscription to another plan' })
  async changePlan(@CurrentUser() user: JwtPayload, @Body() dto: ChangePlanDto) {
    await this.subscription.changePlan(user, dto.plan);
  }

  @Post('portal')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Open the payment settings on the page of Paddle' })
  async openPortal(@Tenant() tenant: TenantContext) {
    return this.customers.openPortal(tenant.organizationId);
  }

  @Post('coupon')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Use a coupon for the running subscription' })
  async addCoupon(@CurrentUser() user: JwtPayload, @Body() dto: CouponDto) {
    await this.subscription.addCoupon(user, dto.coupon);
  }

  @Public()
  @SkipAudit()
  @SkipThrottle()
  @Post('webhook')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Receive a signed event from Paddle' })
  async receivePaddle(@Req() request: RawBodyRequest<Request>) {
    await this.state.receive(request.rawBody ?? Buffer.alloc(0), String(request.headers['paddle-signature']));
  }
}
