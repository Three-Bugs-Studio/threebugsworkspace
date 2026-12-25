import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseEnumPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CONNECTION_PROVIDERS, ConnectionProvider, TenantContext, UserRole } from '@threebugs/types';
import { CurrentUser, Roles } from '../auth/decorators';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { ConnectionsService } from './connections.service';
import { SaveConnectionDto } from './dto/connection.dto';

const ProviderParam = () =>
  Param('provider', new ParseEnumPipe(Object.fromEntries(CONNECTION_PROVIDERS.map((name) => [name, name]))));

@ApiTags('Integrations')
@ApiBearerAuth()
@Roles(UserRole.OWNER, UserRole.ADMIN)
@Controller('projects/:projectId/connections')
export class ConnectionsController {
  constructor(private readonly connections: ConnectionsService) {}

  @Get()
  @ApiOperation({ summary: 'List the services that are connected to a project' })
  async listConnections(@Tenant() tenant: TenantContext, @Param('projectId') projectId: string) {
    return this.connections.list(tenant.organizationId, projectId);
  }

  @Put(':provider')
  @ApiOperation({ summary: 'Connect GitHub, Vercel or Netlify. A new secret is shown only once.' })
  async saveConnection(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Param('projectId') projectId: string,
    @ProviderParam() provider: ConnectionProvider,
    @Body() dto: SaveConnectionDto,
  ) {
    return this.connections.save(tenant.organizationId, projectId, userId, provider, dto);
  }

  @Delete(':provider')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Disconnect a service from a project' })
  async deleteConnection(
    @Tenant() tenant: TenantContext,
    @Param('projectId') projectId: string,
    @ProviderParam() provider: ConnectionProvider,
  ) {
    await this.connections.delete(tenant.organizationId, projectId, provider);
  }
}
