import { Controller, Get, Post, Patch, Delete, Body, Param, HttpStatus, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TasksService } from './tasks.service';
import { CreateTaskDto, UpdateTaskDto, MoveTaskDto, AddDependencyDto } from './dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { UserRole, JwtPayload, TenantContext } from '@threebugs/types';

@ApiTags('Tasks & Kanban')
@ApiBearerAuth()
@Controller('api/v1/projects/:projectId/tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER, UserRole.CLIENT)
  @ApiOperation({ summary: 'Get all tasks for a project ordered for Kanban board' })
  async getTasks(
    @Tenant() tenant: TenantContext,
    @Param('projectId') projectId: string,
  ) {
    return this.tasksService.getTasksByProject(projectId, tenant.organizationId);
  }

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new task with optional dependency links' })
  async createTask(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('projectId') projectId: string,
    @Body() dto: CreateTaskDto,
  ) {
    const workspaceId = tenant.workspaceId || user.workspaceId || '';
    return this.tasksService.createTask(tenant.organizationId, workspaceId, projectId, user.sub, dto);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @ApiOperation({ summary: 'Update task properties' })
  async updateTask(
    @Tenant() tenant: TenantContext,
    @Param('id') taskId: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.updateTask(taskId, tenant.organizationId, dto);
  }

  @Post(':id/move')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Move task between Kanban columns with position reordering' })
  async moveTask(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('id') taskId: string,
    @Body() dto: MoveTaskDto,
  ) {
    return this.tasksService.moveTask(taskId, tenant.organizationId, user.sub, dto);
  }

  @Post(':id/dependencies')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a dependency link to an antecedent task (DAG validated)' })
  async addDependency(
    @Tenant() tenant: TenantContext,
    @Param('id') taskId: string,
    @Body() dto: AddDependencyDto,
  ) {
    return this.tasksService.addDependency(taskId, dto.dependsOnTaskId, tenant.organizationId);
  }

  @Delete(':id/dependencies/:dependsOnTaskId')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @ApiOperation({ summary: 'Remove a dependency link from a task' })
  async removeDependency(
    @Tenant() tenant: TenantContext,
    @Param('id') taskId: string,
    @Param('dependsOnTaskId') dependsOnTaskId: string,
  ) {
    return this.tasksService.removeDependency(taskId, dependsOnTaskId, tenant.organizationId);
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @ApiOperation({ summary: 'Delete a task' })
  async deleteTask(
    @Tenant() tenant: TenantContext,
    @Param('id') taskId: string,
  ) {
    return this.tasksService.deleteTask(taskId, tenant.organizationId);
  }
}
