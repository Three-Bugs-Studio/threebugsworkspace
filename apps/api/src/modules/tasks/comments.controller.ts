import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtPayload, TenantContext } from '@threebugs/types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { CommentsService } from './comments.service';
import { CommentDto } from './dto';

/** Open to every role, clients included: the service only finds tasks that the user may see. */
@ApiTags('Comments & Activity')
@ApiBearerAuth()
@Controller('projects/:projectId')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get('people')
  @ApiOperation({ summary: 'List everyone who can open the project' })
  async listPeople(@Tenant() tenant: TenantContext, @Param('projectId') projectId: string) {
    return this.commentsService.listPeople(projectId, tenant);
  }

  @Get('tasks/:taskId/activity')
  @ApiOperation({ summary: 'Get the history of a task, newest first' })
  async listActivity(
    @Tenant() tenant: TenantContext,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
  ) {
    return this.commentsService.listActivity(projectId, taskId, tenant);
  }

  @Get('tasks/:taskId/comments')
  @ApiOperation({ summary: 'Get the comments of a task, oldest first' })
  async listComments(
    @Tenant() tenant: TenantContext,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
  ) {
    return this.commentsService.listComments(projectId, taskId, tenant);
  }

  @Post('tasks/:taskId/comments')
  @ApiOperation({ summary: 'Comment on a task' })
  async addComment(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Body() dto: CommentDto,
  ) {
    return this.commentsService.addComment(projectId, taskId, tenant, user.sub, dto.body);
  }

  @Patch('tasks/:taskId/comments/:commentId')
  @ApiOperation({ summary: 'Edit your own comment' })
  async editComment(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Param('commentId') commentId: string,
    @Body() dto: CommentDto,
  ) {
    return this.commentsService.editComment(projectId, taskId, commentId, tenant, user.sub, dto.body);
  }

  @Delete('tasks/:taskId/comments/:commentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a comment. It keeps its place in the thread.' })
  async deleteComment(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('projectId') projectId: string,
    @Param('taskId') taskId: string,
    @Param('commentId') commentId: string,
  ) {
    await this.commentsService.deleteComment(projectId, taskId, commentId, tenant, user);
  }
}
