import { Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { TenantContext } from '@threebugs/types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List your notifications, newest first' })
  @ApiQuery({ name: 'cursor', required: false, description: 'nextCursor of the page before' })
  async listNotifications(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.notificationsService.list(userId, tenant, cursor);
  }

  @SkipAudit()
  @Post(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markNotificationRead(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    await this.notificationsService.markRead(userId, id);
  }
}
