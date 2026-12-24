import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TenantContext, UserRole } from '@threebugs/types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { CreateRecurringTaskDto, UpdateRecurringTaskDto } from './dto/recurring-task.dto';
import { RecurringTasksService } from './recurring-tasks.service';

@ApiTags('Recurring Tasks')
@ApiBearerAuth()
@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
@Controller('projects/:projectId/recurring-tasks')
export class RecurringTasksController {
  constructor(private readonly recurringTasksService: RecurringTasksService) {}

  @Get()
  @ApiOperation({ summary: 'List the recurring tasks of a project' })
  async listRecurringTasks(@Tenant() tenant: TenantContext, @Param('projectId') projectId: string) {
    return this.recurringTasksService.list(tenant.organizationId, projectId);
  }

  @Post()
  @ApiOperation({ summary: 'Create the same task every day, week or month' })
  async createRecurringTask(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Param('projectId') projectId: string,
    @Body() dto: CreateRecurringTaskDto,
  ) {
    return this.recurringTasksService.create(tenant.organizationId, projectId, userId, dto);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Switch a recurring task on or off' })
  async updateRecurringTask(
    @Tenant() tenant: TenantContext,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() dto: UpdateRecurringTaskDto,
  ) {
    await this.recurringTasksService.setActive(tenant.organizationId, projectId, id, dto.isActive);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a recurring task. The tasks it created stay.' })
  async deleteRecurringTask(
    @Tenant() tenant: TenantContext,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
  ) {
    await this.recurringTasksService.delete(tenant.organizationId, projectId, id);
  }
}
