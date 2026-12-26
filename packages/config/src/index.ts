import { z } from 'zod';

/** For settings that only work together. */
const allOrNone = (...settings: (string | undefined)[]) => settings.every(Boolean) || !settings.some(Boolean);

/** Like https://app.example.com, without a path or a slash at the end. Anything else breaks links and logins. */
const isPublicAddress = (address: string) => {
  try {
    const { protocol, origin } = new URL(address);
    return protocol === 'https:' && origin === address;
  } catch {
    return false;
  }
};

const isThisComputer = (address: string) => /^\w+:\/\/([^@/]*@)?(localhost|127\.0\.0\.1|\[::1\])(:|\/|\?|$)/i.test(address);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('4000'),
  DATABASE_URL: z.string().min(1),
  DIRECT_URL: z.string().optional(),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must have at least 32 characters')
    .refine((secret) => !secret.startsWith('super-secret'), 'JWT_SECRET is the public example value, generate your own'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().default('http://localhost:4000/api/v1/auth/google/callback'),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  GITHUB_CALLBACK_URL: z.string().default('http://localhost:4000/api/v1/auth/github/callback'),
  // Where other services reach this API: webhooks and the company login.
  API_URL: z.string().default('http://localhost:4000'),
  FRONTEND_URL: z.string().default('http://localhost:3000'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),
  SMTP_URL: z.string().default('smtp://localhost:1025'),
  MAIL_FROM: z.string().default('Three Bugs Workspace <no-reply@localhost>'),
  // Without it the API docs are off in production.
  API_DOCS_PASSWORD: z.string().min(12, 'API_DOCS_PASSWORD must have at least 12 characters').optional(),
  // The header with the address of the visitor, such as cf-connecting-ip. Only behind a proxy that always sets it
  // itself: otherwise anyone can send it and get around the limits.
  CLIENT_IP_HEADER: z.string().toLowerCase().optional(),
  // Where errors are reported. Without it, nothing is sent anywhere.
  SENTRY_DSN: z.string().url('SENTRY_DSN must be an address').optional(),
  THROTTLE_TTL: z.string().transform(Number).default('60'),
  THROTTLE_LIMIT: z.string().transform(Number).default('100'),
  THROTTLE_AUTH_LIMIT: z.string().transform(Number).default('5'),
  // Cloudflare R2, for the pictures in tickets
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().default('three-bugs-attachments'),
  R2_ENDPOINT: z.string().optional(),
  // Billing. All five or none: without them billing is off and every studio may use everything.
  PADDLE_API_KEY: z.string().optional(),
  PADDLE_WEBHOOK_SECRET: z.string().optional(),
  // The monthly price of each paid plan.
  PADDLE_PRICE_STARTER: z.string().optional(),
  PADDLE_PRICE_PRO: z.string().optional(),
  PADDLE_PRICE_UNLIMITED: z.string().optional(),
  // Other addresses only for tests and GitHub Enterprise.
  PADDLE_API_URL: z.string().optional(),
  SLACK_WEBHOOK_ORIGIN: z.string().default('https://hooks.slack.com'),
  GITHUB_API_URL: z.string().default('https://api.github.com'),
}).superRefine((env, context) => {
  // The messages never show a value, because it can be a secret.
  const demand = (isRight: boolean, message: string) => {
    if (!isRight) context.addIssue({ code: z.ZodIssueCode.custom, message });
  };

  demand(
    allOrNone(
      env.PADDLE_API_KEY,
      env.PADDLE_WEBHOOK_SECRET,
      env.PADDLE_PRICE_STARTER,
      env.PADDLE_PRICE_PRO,
      env.PADDLE_PRICE_UNLIMITED,
    ),
    'Set all of PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET and the three PADDLE_PRICE_ settings, or none',
  );
  demand(allOrNone(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET), 'Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or none');
  demand(allOrNone(env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET), 'Set both GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET, or none');
  demand(
    allOrNone(env.R2_ACCESS_KEY_ID, env.R2_SECRET_ACCESS_KEY, env.R2_ACCOUNT_ID || env.R2_ENDPOINT),
    'Set R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_ACCOUNT_ID, or none',
  );

  // On your own computer the addresses are http://localhost.
  if (env.NODE_ENV !== 'production') return;
  const rule = 'must be like https://app.example.com in production, without a path or a slash at the end';
  demand(isPublicAddress(env.FRONTEND_URL), `FRONTEND_URL ${rule}`);
  demand(isPublicAddress(env.API_URL), `API_URL ${rule}`);
  demand(
    env.ALLOWED_ORIGINS.split(',').every((origin) => isPublicAddress(origin.trim())),
    `ALLOWED_ORIGINS ${rule}, with commas between several`,
  );
  demand(!isThisComputer(env.SMTP_URL), 'SMTP_URL must not point to this computer in production');
});

export type EnvConfig = z.infer<typeof envSchema>;
