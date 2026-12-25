import { Controller, Get, Ip, Query, Req, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Readable } from 'stream';
import { Extra, JwtPayload, TenantContext, UserRole } from '@threebugs/types';
import { CurrentUser, Roles } from '../auth/decorators';
import { RequiresExtra } from '../plans';
import { Tenant } from '../workspace/decorators';
import { auditChanges } from './audit-changes';
import { AuditService } from './audit.service';
import { AuditFilterDto } from './dto/audit-filter.dto';

@ApiTags('Audit Log')
@ApiBearerAuth()
@Roles(UserRole.OWNER)
// Only for reading. Changes are recorded on every plan, so that the log has no gap later.
@RequiresExtra(Extra.AUDIT_LOG)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'List who changed what, newest first' })
  async listAuditLogs(@Tenant() tenant: TenantContext, @Query() filter: AuditFilterDto) {
    return this.auditService.list(tenant.organizationId, filter);
  }

  @Get('export')
  @ApiOperation({ summary: 'Download the audit log as CSV' })
  async exportAuditLogs(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Ip() ip: string,
    @Req() request: Request,
    @Query() filter: AuditFilterDto,
  ) {
    // Written first: without this entry there is no export.
    await this.auditService.record({
      organizationId: tenant.organizationId,
      actorId: user.sub,
      actorEmail: user.email,
      ip,
      method: request.method,
      path: request.path,
      action: 'exportAuditLogs',
      changes: auditChanges(null, filter),
    });
    return new StreamableFile(Readable.from(this.auditService.exportCsv(tenant.organizationId, filter)), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="audit-log-${new Date().toISOString().slice(0, 10)}.csv"`,
    });
  }
}
