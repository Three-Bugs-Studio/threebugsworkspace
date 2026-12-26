import { Global, Module } from '@nestjs/common';
import { JobsService } from './jobs.service';

/** One for the whole server, because it knows all kinds of jobs. */
@Global()
@Module({
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}
