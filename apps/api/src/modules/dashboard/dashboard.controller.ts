import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtPayload, TenantContext } from '@threebugs/types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @ApiOperation({ summary: 'What waits for you, three projects with their progress, and the first steps' })
  async getDashboard(@Tenant() tenant: TenantContext, @CurrentUser() user: JwtPayload) {
    return this.dashboardService.getDashboard(tenant, user);
  }
}
