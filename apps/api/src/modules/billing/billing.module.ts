import { Module } from '@nestjs/common';
import { AuditModule } from '../audit';
import { PlansModule } from '../plans';
import { ProjectsModule } from '../projects/projects.module';
import { BillingController } from './billing.controller';
import { CouponsService } from './coupons.service';
import { CustomersService } from './customers.service';
import { InvoicesService } from './invoices.service';
import { PaddleClient } from './paddle.client';
import { SubscriptionStateService } from './subscription-state.service';
import { SubscriptionService } from './subscription.service';

@Module({
  imports: [AuditModule, PlansModule, ProjectsModule],
  controllers: [BillingController],
  providers: [
    PaddleClient,
    CouponsService,
    CustomersService,
    InvoicesService,
    SubscriptionStateService,
    SubscriptionService,
  ],
  exports: [SubscriptionService],
})
export class BillingModule {}
