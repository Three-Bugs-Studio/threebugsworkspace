import { createServer } from 'http';

interface Person {
  id: string;
  email: string;
  name: string;
  isVerified: boolean;
}

/** The code that Google or GitHub would give the browser. Here it simply says who logged in. */
export const toLoginCode = (person: Person) => Buffer.from(JSON.stringify(person)).toString('base64url');

/** Just enough of Google and GitHub to log a person in. The token is the code again. */
export const createFakeLogin = () =>
  createServer(async (request, response) => {
    const url = new URL(request.url!, 'http://login');
    const reply = (body: object) => response.setHeader('content-type', 'application/json').end(JSON.stringify(body));
    if (request.method === 'POST') {
      let form = '';
      for await (const chunk of request) form += chunk;
      return reply({ access_token: new URLSearchParams(form).get('code'), token_type: 'bearer' });
    }
    const token = url.searchParams.get('access_token') ?? request.headers.authorization!.split(' ')[1];
    const { id, email, name, isVerified }: Person = JSON.parse(Buffer.from(token, 'base64url').toString());
    if (url.pathname === '/user/emails') return reply([{ email, primary: true, verified: isVerified }]);
    // GitHub reads id and login, Google reads the rest.
    return reply({ id, login: name, name, sub: id, given_name: name, email, email_verified: isVerified });
  });
