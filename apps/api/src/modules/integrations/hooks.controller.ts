import {
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  RawBodyRequest,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { PrismaService } from '../../core/prisma/prisma.service';
import { decrypt } from '../../core/secret';
import { SkipAudit } from '../audit/skip-audit.decorator';
import { Public } from '../auth/decorators';
import { DeploymentsService } from './deployments.service';
import { GithubService } from './github.service';
import { isSigned } from './signature';

@ApiTags('Integrations')
@Controller('hooks')
export class HooksController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly github: GithubService,
    private readonly deployments: DeploymentsService,
  ) {}

  @Public()
  @SkipAudit()
  // All studios share the few addresses that these services send from.
  @Throttle({ default: { limit: 1200, ttl: 60_000 } })
  @Post(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Receive a signed event from GitHub, Vercel or Netlify' })
  async receive(@Param('id') id: string, @Req() request: RawBodyRequest<Request>): Promise<void> {
    const connection = await this.prisma.projectConnection.findUnique({
      where: { id },
      include: { project: { select: { id: true, organizationId: true } } },
    });
    if (!connection) {
      throw new NotFoundException('Connection not found');
    }
    const { provider, project } = connection;
    if (!request.rawBody || !isSigned(provider, request.rawBody, request.headers, decrypt(connection.secret))) {
      throw new UnauthorizedException('Wrong signature');
    }
    // GitHub can also send a form with the JSON in one field.
    const payload = typeof request.body.payload === 'string' ? JSON.parse(request.body.payload) : request.body;
    if (provider === 'GITHUB') {
      await this.github.receive(connection, String(request.headers['x-github-event']), payload);
    } else {
      await this.deployments.receive(provider, project, payload);
    }
  }
}
