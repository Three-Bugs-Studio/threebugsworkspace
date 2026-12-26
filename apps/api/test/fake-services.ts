import { execFileSync } from 'child_process';
import { randomBytes } from 'crypto';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { createServer, IncomingMessage } from 'http';
import { createRequire } from 'module';
import { tmpdir } from 'os';
import { join } from 'path';
import { inflateRawSync } from 'zlib';

export const PADDLE_WEBHOOK_SECRET = 'pdl_ntfset_test';

/** The monthly price of each paid plan, in cents. */
const PADDLE_PRICES: Record<string, number> = { pri_starter: 800, pri_pro: 1600, pri_unlimited: 5000 };

/** Just enough of Slack, GitHub and Paddle to see what the API sends. Real ones may behave differently. */
export function createFakeServices() {
  const state = {
    slackStatus: 200,
    slack: [] as any[],
    github: [] as { path: string; authorization?: string; body: any }[],
    customers: [] as any[],
    subscriptions: [] as any[],
    updates: [] as { path: string; body: any }[],
    checkouts: [] as any[],
    isCancelBroken: false,
  };
  const read = async (request: IncomingMessage) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString();
  };

  const paddle = (method: string, path: string, query: URLSearchParams, body: any): any => {
    const refuse = (code: string, detail: string) => ({ error: { type: 'request_error', code, detail } });
    const details = (priceId: string, discountId?: string) => {
      const subtotal = PADDLE_PRICES[priceId];
      const discount = discountId === 'dsc_WELCOME20' ? subtotal / 5 : 0;
      const total = String(subtotal - discount);
      return { totals: { subtotal: String(subtotal), discount: String(discount), tax: '0', total, grand_total: total } };
    };
    const subscription = state.subscriptions.find(({ id }) => path.split('/')[2] === id);
    if (body.discount_id === 'dsc_USEDUP' || body.discount?.id === 'dsc_USEDUP') {
      return refuse('discount_usage_limit_exceeded', 'Used too often.');
    }
    if (path === '/customers') {
      if (method === 'GET') return { data: state.customers.filter(({ email }) => email === query.get('email')) };
      if (state.customers.some(({ email }) => email === body.email)) return refuse('customer_already_exists', 'Exists.');
      const customer = { ...body, id: `ctm_${body.custom_data.organizationId}` };
      state.customers.push(customer);
      return { data: customer };
    }
    const customer = state.customers.find(({ id }) => method === 'PATCH' && path === `/customers/${id}`);
    if (customer) return { data: Object.assign(customer, body) };
    if (path.endsWith('/portal-sessions')) return { data: { urls: { general: { overview: 'https://customer-portal.paddle.com/1' } } } };
    if (path === '/subscriptions') {
      return { data: state.subscriptions.filter(({ customer_id }) => customer_id === query.get('customer_id')) };
    }
    if (subscription && path.endsWith('/cancel')) {
      if (state.isCancelBroken) return { error: { type: 'api_error', code: 'internal_error', detail: 'Broken.' } };
      return { data: Object.assign(subscription, { status: 'canceled' }) };
    }
    if (subscription) {
      const current = subscription.items[0].price.id;
      const wanted = body.items?.[0].price_id ?? current;
      const next_transaction = { details: details(wanted, body.discount?.id) };
      // Half of the month is left, so half of the difference is charged or given back.
      const difference = (PADDLE_PRICES[wanted] - PADDLE_PRICES[current]) / 2;
      const result = { action: difference > 0 ? 'charge' : 'credit', amount: String(difference) };
      if (method === 'PATCH' && !path.endsWith('/preview')) {
        state.updates.push({ path, body });
        subscription.items = [{ quantity: 1, price: { id: wanted } }];
      }
      return { data: { ...subscription, currency_code: 'USD', next_transaction, update_summary: body.items ? { result } : null } };
    }
    if (path === '/discounts') {
      const known = ['WELCOME20', 'OTHERPLAN', 'USEDUP'].includes(query.get('code')!);
      return { data: known ? [{ id: `dsc_${query.get('code')}` }] : [] };
    }
    if (path === '/transactions/preview') {
      return { data: { currency_code: 'USD', details: details(body.items[0].price_id, body.discount_id) } };
    }
    if (path === '/transactions/txn_1/invoice') return { data: { url: 'https://paddle.example.com/txn_1.pdf' } };
    if (path === '/transactions' && method === 'POST') {
      state.checkouts.push(body);
      return { data: { id: 'txn_new' } };
    }
    if (path === '/transactions') {
      const paid = { status: 'completed', created_at: '2026-12-01T00:00:00Z', billed_at: null, currency_code: 'USD', details: details('pri_pro') };
      const all = [
        { ...paid, id: 'txn_2', origin: 'subscription_payment_method_change', invoice_number: null },
        { ...paid, id: 'txn_1', origin: 'web', invoice_number: 'A-1' },
      ];
      return { data: all.filter(({ id }) => !query.has('id') || id === query.get('id')) };
    }
    return refuse('not_found', `The fake does not know ${method} ${path}`);
  };

  const server = createServer(async (request, response) => {
    const { pathname, searchParams } = new URL(request.url!, 'http://fake');
    const text = await read(request);
    const send = (status: number, body: object) =>
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (pathname.startsWith('/services/')) {
      state.slack.push(JSON.parse(text));
      return send(state.slackStatus, {});
    }
    if (pathname.startsWith('/repos/')) {
      state.github.push({ path: pathname, authorization: request.headers.authorization, body: JSON.parse(text) });
      return send(201, {});
    }
    const answer = paddle(request.method!, pathname, searchParams, text ? JSON.parse(text) : {});
    return send(answer.error ? 400 : 200, answer);
  });
  return { server, state };
}

/** An identity provider that signs what the tests ask it to. */
export function createIdentityProvider(issuer: string) {
  const folder = mkdtempSync(join(tmpdir(), 'idp-'));
  const [keyFile, certificateFile] = [join(folder, 'key.pem'), join(folder, 'certificate.pem')];
  execFileSync(
    'openssl',
    ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=idp', '-keyout', keyFile, '-out', certificateFile],
    // Git Bash would read /CN=idp as a path.
    { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } },
  );
  const [privateKey, certificate] = [keyFile, certificateFile].map((file) => readFileSync(file, 'utf8'));
  rmSync(folder, { recursive: true });
  // The library that node-saml checks signatures with.
  const { SignedXml } = createRequire(require.resolve('@node-saml/node-saml'))('xml-crypto');

  /** Answers a login, like the page of the identity provider does after the password. */
  const answer = (loginAddress: string, email: string, attributes: Record<string, string[]> = {}, isSigned = true) => {
    const request = inflateRawSync(Buffer.from(new URL(loginAddress).searchParams.get('SAMLRequest')!, 'base64')).toString();
    const pick = (name: string) => new RegExp(`${name}="([^"]+)"`).exec(request)![1];
    const [requestId, callbackUrl] = [pick(' ID'), pick('AssertionConsumerServiceURL')];
    const audience = />([^<]+)<\/saml:Issuer>/.exec(request)![1];
    const id = () => `_${randomBytes(16).toString('hex')}`;
    const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
    const values = Object.entries(attributes)
      .map(([name, list]) => `<saml:Attribute Name="${name}">${list.map((value) => `<saml:AttributeValue>${value}</saml:AttributeValue>`).join('')}</saml:Attribute>`)
      .join('');
    const xml = `<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="${id()}" Version="2.0" IssueInstant="${at(0)}" Destination="${callbackUrl}" InResponseTo="${requestId}"><saml:Issuer>${issuer}</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status><saml:Assertion ID="${id()}" Version="2.0" IssueInstant="${at(0)}"><saml:Issuer>${issuer}</saml:Issuer><saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">${email}</saml:NameID><saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer"><saml:SubjectConfirmationData NotOnOrAfter="${at(5)}" Recipient="${callbackUrl}" InResponseTo="${requestId}"/></saml:SubjectConfirmation></saml:Subject><saml:Conditions NotBefore="${at(-5)}" NotOnOrAfter="${at(5)}"><saml:AudienceRestriction><saml:Audience>${audience}</saml:Audience></saml:AudienceRestriction></saml:Conditions><saml:AuthnStatement AuthnInstant="${at(0)}"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:Password</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement>${values && `<saml:AttributeStatement>${values}</saml:AttributeStatement>`}</saml:Assertion></samlp:Response>`;
    if (!isSigned) return Buffer.from(xml).toString('base64');
    const signature = new SignedXml({
      privateKey,
      signatureAlgorithm: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
      canonicalizationAlgorithm: 'http://www.w3.org/2001/10/xml-exc-c14n#',
    });
    const assertion = "//*[local-name(.)='Assertion']";
    signature.addReference({
      xpath: assertion,
      digestAlgorithm: 'http://www.w3.org/2001/04/xmlenc#sha256',
      transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature', 'http://www.w3.org/2001/10/xml-exc-c14n#'],
    });
    signature.computeSignature(xml, { location: { reference: `${assertion}/*[local-name(.)='Issuer']`, action: 'after' } });
    return Buffer.from(signature.getSignedXml()).toString('base64');
  };
  return { certificate, answer };
}
