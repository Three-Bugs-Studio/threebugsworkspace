import { execFileSync } from 'child_process';
import { randomBytes } from 'crypto';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { createServer, IncomingMessage } from 'http';
import { createRequire } from 'module';
import { tmpdir } from 'os';
import { join } from 'path';
import { inflateRawSync } from 'zlib';

export const STRIPE_WEBHOOK_SECRET = 'whsec_test';

/** Just enough of Slack, GitHub and Stripe to see what the API sends. Real ones may behave differently. */
export function createFakeServices() {
  const state = {
    slackStatus: 200,
    slack: [] as any[],
    github: [] as { path: string; authorization?: string; body: any }[],
    subscriptions: [] as any[],
    updates: [] as { path: string; fields: Record<string, string> }[],
    checkouts: [] as Record<string, string>[],
  };
  const read = async (request: IncomingMessage) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString();
  };

  const stripe = (method: string, path: string, query: URLSearchParams, fields: Record<string, string>): any => {
    const list = (data: any[]) => ({ object: 'list', data, has_more: false, url: path });
    const subscription = state.subscriptions.find(({ id }) => path.endsWith(id));
    if (method === 'POST' && path !== '/v1/invoices/create_preview') state.updates.push({ path, fields });
    if (path === '/v1/customers') return { id: `cus_${fields['metadata[organizationId]']}` };
    if (path === '/v1/subscriptions') {
      return list(state.subscriptions.filter(({ customer }) => customer === query.get('customer')));
    }
    if (subscription) {
      if (fields['items[0][quantity]']) subscription.items.data[0].quantity = Number(fields['items[0][quantity]']);
      return subscription;
    }
    if (path === '/v1/promotion_codes') {
      const known = ['WELCOME20', 'OTHERPLAN', 'NEWONLY'].includes(query.get('code')!);
      return list(known ? [{ id: `promo_${query.get('code')}` }] : []);
    }
    if (path === '/v1/invoices/create_preview') {
      const code = fields['discounts[0][promotion_code]'];
      if (code === 'promo_NEWONLY') return { error: { type: 'invalid_request_error', message: 'Only for new customers.' } };
      const seats = Number(fields['subscription_details[items][0][quantity]'] ?? 1);
      const discount = code === 'promo_WELCOME20' ? seats * 200 : 0;
      return {
        currency: 'usd',
        subtotal: seats * 1000,
        total_discount_amounts: [{ amount: discount }],
        total_taxes: [],
        total: seats * 1000 - discount,
      };
    }
    if (path === '/v1/checkout/sessions') {
      state.checkouts.push(fields);
      return { id: 'cs_1', url: 'https://checkout.stripe.com/c/pay/cs_1' };
    }
    if (path === '/v1/billing_portal/sessions') return { id: 'bps_1', url: 'https://billing.stripe.com/p/session/1' };
    if (path === '/v1/invoices') {
      const invoice = { currency: 'usd', total: 2000, created: 1_760_000_000 };
      return list([
        { ...invoice, id: 'in_2', number: null, status: 'draft' },
        { ...invoice, id: 'in_1', number: 'A-1', status: 'paid', invoice_pdf: 'https://pay.stripe.com/invoice/in_1/pdf' },
      ]);
    }
    return { error: { type: 'invalid_request_error', message: `The fake does not know ${method} ${path}` } };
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
    const answer = stripe(request.method!, pathname, searchParams, Object.fromEntries(new URLSearchParams(text)));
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
