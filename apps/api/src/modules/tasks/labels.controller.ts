import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TenantContext, UserRole } from '@threebugs/types';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { CreateLabelDto } from './dto';
import { LabelsService } from './labels.service';

@ApiTags('Tasks & Kanban')
@ApiBearerAuth()
@Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
@Controller('labels')
export class LabelsController {
  constructor(private readonly labelsService: LabelsService) {}

  @Get()
  @ApiOperation({ summary: 'List the labels of the organization' })
  async listLabels(@Tenant() tenant: TenantContext) {
    return this.labelsService.list(tenant.organizationId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a label' })
  async createLabel(@Tenant() tenant: TenantContext, @Body() dto: CreateLabelDto) {
    return this.labelsService.create(tenant.organizationId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a label and take it off every task' })
  async deleteLabel(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    await this.labelsService.delete(tenant.organizationId, id);
  }
}
