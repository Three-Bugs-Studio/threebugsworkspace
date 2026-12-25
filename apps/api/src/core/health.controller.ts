import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../modules/auth/decorators';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  /** Pinged every few minutes, so it must not query the database: that would keep it awake too. */
  @Public()
  @Get()
  @ApiOperation({ summary: 'Tell that the API is running' })
  check() {
    return { status: 'ok' };
  }
}
