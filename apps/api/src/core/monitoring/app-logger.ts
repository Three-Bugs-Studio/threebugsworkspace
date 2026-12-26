import { ConsoleLogger, LogLevel } from '@nestjs/common';
import { env } from '../env';
import { getCurrentRequest } from './current-request';
import { reportError } from './report-error';

const isProduction = env.NODE_ENV === 'production';

/** Writes one line of JSON for each entry in production, so that a log service can search it. Reports every error. */
export class AppLogger extends ConsoleLogger {
  // Nest passes the stack, if there is one, and then the name of the class.
  error(message: any, ...details: any[]) {
    super.error(message, ...details);
    const context = details.length > 0 ? details[details.length - 1] : undefined;
    const stack = details.find((detail) => typeof detail === 'string' && detail.includes('\n    at '));
    reportError(String(message), stack, context === stack ? undefined : context);
  }

  protected printMessages(messages: unknown[], context = '', level: LogLevel = 'log', stream?: 'stdout' | 'stderr') {
    if (!isProduction) {
      // The lines of the requests are for production. Locally the browser shows them.
      if (context !== 'Request') super.printMessages(messages, context, level, stream);
      return;
    }
    for (const message of messages) {
      // Only plain objects have parts to search. An error would be empty.
      const content = message?.constructor === Object ? message : { message: String(message) };
      this.print({ level, context, ...getCurrentRequest(), ...content }, stream);
    }
  }

  protected printStackTrace(stack: string) {
    if (!stack) return;
    if (isProduction) this.print({ level: 'error', ...getCurrentRequest(), stack }, 'stderr');
    else super.printStackTrace(stack);
  }

  private print(line: object, stream: 'stdout' | 'stderr' = 'stdout') {
    process[stream].write(`${JSON.stringify({ time: new Date().toISOString(), ...line })}\n`);
  }
}
