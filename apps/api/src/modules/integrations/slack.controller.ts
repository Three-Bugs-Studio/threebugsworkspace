import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Extra, TenantContext, UserRole } from '@threebugs/types';
import { Roles } from '../auth/decorators';
import { RequiresExtra } from '../plans';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { SaveSlackDto } from './dto/slack.dto';
import { SlackService } from './slack.service';

@ApiTags('Integrations')
@ApiBearerAuth()
@Roles(UserRole.OWNER, UserRole.ADMIN)
@Controller('integrations/slack')
export class SlackController {
  constructor(private readonly slack: SlackService) {}

  @Get()
  @ApiOperation({ summary: 'Show whether Slack is connected. Never shows the address.' })
  async getSlack(@Tenant() tenant: TenantContext) {
    return this.slack.get(tenant.organizationId);
  }

  // Without the plan, a saved connection can still be seen and removed.
  @Put()
  @RequiresExtra(Extra.SLACK)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Connect a Slack channel. Sends a first message to it.' })
  async connectSlack(@Tenant() tenant: TenantContext, @Body() dto: SaveSlackDto) {
    await this.slack.save(tenant.organizationId, dto.secretUrl);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Disconnect Slack' })
  async disconnectSlack(@Tenant() tenant: TenantContext) {
    await this.slack.delete(tenant.organizationId);
  }
}
