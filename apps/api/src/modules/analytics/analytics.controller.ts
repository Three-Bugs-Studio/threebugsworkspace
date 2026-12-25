import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Extra, TenantContext, UserRole } from '@threebugs/types';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequiresExtra } from '../plans';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { AnalyticsService } from './analytics.service';
import { AnalyticsFilterDto } from './dto/analytics-filter.dto';

@ApiTags('Analytics')
@ApiBearerAuth()
@RequiresExtra(Extra.ANALYTICS)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get()
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @ApiOperation({ summary: 'Completed and open tasks per day, and the average time a task takes' })
  async getAnalytics(@Tenant() tenant: TenantContext, @Query() filter: AnalyticsFilterDto) {
    return this.analyticsService.getAnalytics(tenant.organizationId, filter);
  }
}
