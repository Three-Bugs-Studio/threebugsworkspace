import { Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { Prisma } from '@threebugs/database';
import { env } from '../env';
import { JobsService } from '../jobs';

const EMAIL = 'email';

interface Email {
  to: string;
  subject: string;
  text: string;
}

/** Sends emails. Most of them as a job, so that a mail server that is down for a while loses none. */
@Injectable()
export class MailService {
  private readonly transport = createTransport({ url: env.SMTP_URL, connectionTimeout: 10_000, socketTimeout: 30_000 });

  constructor(private readonly jobs: JobsService) {
    jobs.define<Email>(EMAIL, ({ to, subject, text }) => this.send(to, subject, text));
  }

  /** For a person who waits and must see at once when it failed. */
  async send(to: string, subject: string, text: string): Promise<void> {
    await this.transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
  }

  /** The same email to each address, tried again when it fails. */
  async sendLater(to: string[], subject: string, text: string): Promise<void> {
    if (to.length > 0) await this.jobs.add<Email>(EMAIL, to.map((each) => ({ to: each, subject, text })));
  }

  /** Like sendLater, but saved in the same step as a change. Start the jobs after that step. */
  async saveForLater(db: Prisma.TransactionClient, to: string, subject: string, text: string): Promise<void> {
    await this.jobs.save<Email>(db, EMAIL, [{ to, subject, text }]);
  }
}
