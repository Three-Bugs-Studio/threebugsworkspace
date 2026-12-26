import { createServer } from 'net';

/** Just enough SMTP to receive a message. It refuses mailboxes that start with "broken". */
export const createSmtpSink = (mails: string[]) =>
  createServer((socket) => {
    let inBody = false;
    let body = '';
    socket.write('220 sink\r\n');
    socket.on('data', (chunk) => {
      const text = chunk.toString();
      if (inBody) {
        body += text;
        if (!body.endsWith('\r\n.\r\n')) return;
        mails.push(body.replace(/=\r\n/g, '').replace(/=3D/g, '='));
        inBody = false;
        body = '';
        socket.write('250 ok\r\n');
      } else if (/^DATA/i.test(text)) {
        inBody = true;
        socket.write('354 go\r\n');
      } else {
        if (/^RCPT TO:<broken/i.test(text)) return void socket.write('550 no such mailbox\r\n');
        socket.write(/^QUIT/i.test(text) ? '221 bye\r\n' : '250 ok\r\n');
      }
    });
    socket.on('error', () => undefined);
  });
