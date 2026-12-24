import { Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { env } from '../env';

@Injectable()
export class MailService {
  private readonly transport = createTransport({ url: env.SMTP_URL, connectionTimeout: 10_000 });

  async send(to: string, subject: string, text: string): Promise<void> {
    await this.transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
  }
}
