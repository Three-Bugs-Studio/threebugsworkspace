import { Injectable } from '@nestjs/common';
import { ConnectionProvider } from '@threebugs/types';
import { findMentioned } from './references';
import { ConnectedProject, TaskLogService } from './task-log.service';

const VERCEL_STATUS: Record<string, string> = {
  'deployment.created': 'Building',
  'deployment.succeeded': 'Succeeded',
  'deployment.error': 'Failed',
};
const NETLIFY_STATUS: Record<string, string> = { building: 'Building', ready: 'Succeeded', error: 'Failed' };

/** What both services say, in one shape. The text is where a task may be mentioned. */
function read(provider: ConnectionProvider, event: any): { status?: string; text: string; url?: string } {
  if (provider === 'NETLIFY') {
    return {
      status: NETLIFY_STATUS[event.state],
      text: `${event.title ?? ''}\n${event.branch ?? ''}`,
      url: event.deploy_ssl_url ?? event.ssl_url,
    };
  }
  const { url, meta = {} } = event.payload?.deployment ?? {};
  // Repositories on GitLab and Bitbucket use other prefixes for the same names.
  const pick = (name: string) => Object.entries(meta).find(([key]) => key.endsWith(name))?.[1] ?? '';
  return {
    status: VERCEL_STATUS[event.type],
    text: `${pick('CommitMessage')}\n${pick('CommitRef')}`,
    url: url && `https://${url}`,
  };
}

/** Shows in a task when the work on it is online. */
@Injectable()
export class DeploymentsService {
  constructor(private readonly log: TaskLogService) {}

  async receive(provider: ConnectionProvider, project: ConnectedProject, event: any): Promise<void> {
    const { status, text, url } = read(provider, event);
    if (!status) return;
    const name = provider === 'VERCEL' ? 'Vercel' : 'Netlify';
    for (const { id } of await this.log.findByNumbers(project, findMentioned(text))) {
      await this.log.add(project, id, 'deployment', `${status} on ${name}`, url);
    }
  }
}
