import { Controller, Get, Post, Patch, Delete, Body, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole, TenantContext } from '@threebugs/types';
import { ProjectsService } from '../application/projects.service';
import { CreateProjectDto, UpdateProjectDto } from '../application/dtos';
import { Roles } from '../../auth';
import { Tenant } from '../../workspace/decorators';

@ApiTags('Projects')
@ApiBearerAuth()
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @ApiOperation({ summary: 'Create a new project' })
  @ApiResponse({ status: 201, description: 'Project created successfully' })
  async create(@Tenant() tenant: TenantContext, @Body() dto: CreateProjectDto) {
    return this.projectsService.createProject(tenant, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List projects with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAll(
    @Tenant() tenant: TenantContext,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
  ) {
    return this.projectsService.listProjects({
      organizationId: tenant.organizationId,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get project by ID' })
  async findOne(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.projectsService.getProjectById(id, tenant.organizationId);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @ApiOperation({ summary: 'Update project by ID' })
  async update(@Tenant() tenant: TenantContext, @Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.updateProject(id, tenant.organizationId, dto);
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete project by ID' })
  async remove(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    await this.projectsService.deleteProject(id, tenant.organizationId);
  }
}
