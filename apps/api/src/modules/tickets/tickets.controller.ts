import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  PayloadTooLargeException,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtPayload, TenantContext } from '@threebugs/types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Tenant } from '../workspace/decorators/tenant.decorator';
import { CreateTicketDto, TicketFilterDto, TicketMessageBodyDto, UpdateTicketDto } from './dto/ticket.dto';
import { TicketsService } from './tickets.service';

const MAX_PICTURE = 4 * 1024 * 1024;

/** Open to every role: the service only finds the tickets that the user may see. */
@ApiTags('Support Tickets')
@ApiBearerAuth()
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Get()
  @ApiOperation({ summary: 'List tickets, latest activity first. Clients get only their own.' })
  async listTickets(@Tenant() tenant: TenantContext, @Query() filter: TicketFilterDto) {
    return this.ticketsService.list(tenant, filter);
  }

  @Post()
  @ApiOperation({ summary: 'Open a ticket. The author gets a confirmation email.' })
  async createTicket(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateTicketDto,
    @Req() request: Request,
  ) {
    return this.ticketsService.create(tenant, userId, dto, request.headers['user-agent']);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a ticket with its messages' })
  async getTicket(@Tenant() tenant: TenantContext, @Param('id') id: string) {
    return this.ticketsService.get(tenant, id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Close or reopen a ticket, or assign it' })
  async updateTicket(
    @Tenant() tenant: TenantContext,
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateTicketDto,
  ) {
    await this.ticketsService.update(tenant, user, id, dto);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Answer a ticket' })
  async replyToTicket(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() dto: TicketMessageBodyDto,
  ) {
    return this.ticketsService.reply(tenant, userId, id, dto.body);
  }

  @Put(':id/screenshot')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiConsumes('image/jpeg')
  @ApiBody({ schema: { type: 'string', format: 'binary' } })
  @ApiOperation({ summary: 'Add a picture to your own ticket (JPEG, up to 4 MB)' })
  async addScreenshot(
    @Tenant() tenant: TenantContext,
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    if (!request.is('image/jpeg')) {
      throw new BadRequestException('The picture must be a JPEG');
    }
    await this.ticketsService.addScreenshot(tenant, userId, id, await readBody(request));
  }
}

/** Read here and not by a body parser, so that only logged-in people can send a big body. */
async function readBody(request: Request): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_PICTURE) {
      throw new PayloadTooLargeException('The picture is too big');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
