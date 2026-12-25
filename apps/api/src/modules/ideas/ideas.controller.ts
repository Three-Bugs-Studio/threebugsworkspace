import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { TenantContext, UserRole } from '@threebugs/types';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { CreateIdeaDto, UpdateIdeaDto } from './dto/idea.dto';
import { IdeasService } from './ideas.service';

@ApiTags('Ideas & Roadmap')
@ApiBearerAuth()
@Controller('ideas')
export class IdeasController {
  constructor(private readonly ideasService: IdeasService) {}

  @Get()
  @ApiOperation({ summary: 'List ideas, most votes first' })
  @ApiQuery({ name: 'search', required: false })
  async listIdeas(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Query('search') search?: string,
  ) {
    return this.ideasService.list(tenant, userId, typeof search === 'string' ? search : undefined);
  }

  @Post()
  @ApiOperation({ summary: 'Suggest an idea' })
  async createIdea(@Tenant() tenant: TenantContext, @CurrentUser('sub') userId: string, @Body() dto: CreateIdeaDto) {
    return this.ideasService.create(tenant, userId, dto);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Change the status of an idea and tell everyone who voted' })
  async updateIdea(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateIdeaDto,
  ) {
    await this.ideasService.setStatus(tenant, userId, id, dto.status);
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an idea' })
  async deleteIdea(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    await this.ideasService.delete(tenant, id);
  }

  @SkipAudit()
  @Put(':id/vote')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Vote for an idea. A second vote changes nothing.' })
  async voteForIdea(@Tenant() tenant: TenantContext, @CurrentUser('sub') userId: string, @Param('id') id: string) {
    await this.ideasService.vote(tenant, userId, id);
  }

  @SkipAudit()
  @Delete(':id/vote')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Take your vote back' })
  async unvoteIdea(@Tenant() tenant: TenantContext, @CurrentUser('sub') userId: string, @Param('id') id: string) {
    await this.ideasService.unvote(tenant, userId, id);
  }
}
