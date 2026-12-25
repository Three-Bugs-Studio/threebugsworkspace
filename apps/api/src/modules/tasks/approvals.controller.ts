import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtPayload, TenantContext, UserRole } from '@threebugs/types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { ApprovalsService } from './approvals.service';
import { AnswerApprovalDto } from './dto';

@ApiTags('Client approvals')
@ApiBearerAuth()
@Controller('projects/:projectId/tasks/:id')
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Post('approval-request')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Ask the clients of the project to approve a task' })
  async requestApproval(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('projectId') projectId: string,
    @Param('id') taskId: string,
  ) {
    await this.approvalsService.request(projectId, taskId, tenant, user.sub);
  }

  @Delete('approval-request')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take back a request that is not answered yet' })
  async withdrawApproval(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('projectId') projectId: string,
    @Param('id') taskId: string,
  ) {
    await this.approvalsService.withdraw(projectId, taskId, tenant, user.sub);
  }

  @Post('approval')
  @Roles(UserRole.CLIENT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Approve a task or ask for changes, as a client' })
  async answerApproval(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('projectId') projectId: string,
    @Param('id') taskId: string,
    @Body() dto: AnswerApprovalDto,
  ) {
    await this.approvalsService.answer(projectId, taskId, tenant, user.sub, dto);
  }
}
