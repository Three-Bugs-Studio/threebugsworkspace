import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { setTimeout as wait } from 'timers/promises';
import { Public } from '../modules/auth/decorators';
import { PrismaService } from './prisma/prisma.service';

/** A database that needs longer than this is of no use to anyone. It can take a moment to wake up. */
const DATABASE_LIMIT = 10_000;

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Pinged every few minutes, so it must not query the database: that would keep it awake too. */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Tell that the API is running' })
  check() {
    return { status: 'ok' };
  }

  /** For measuring how reliable we are. Asked often, it keeps the database awake. */
  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Tell that the API can reach its database' })
  async checkReady() {
    const isReady = await Promise.race([
      this.prisma.$queryRaw`SELECT 1`.then(() => true, () => false),
      wait(DATABASE_LIMIT, false, { ref: false }),
    ]);
    if (!isReady) throw new ServiceUnavailableException('The database does not answer');
    return { status: 'ok' };
  }
}
