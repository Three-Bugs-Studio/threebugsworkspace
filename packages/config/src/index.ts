import { z } from 'zod';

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
  THROTTLE_TTL: z.string().transform(Number).default('60'),
  THROTTLE_LIMIT: z.string().transform(Number).default('100'),
  THROTTLE_AUTH_LIMIT: z.string().transform(Number).default('5'),
  // Cloudflare R2 / S3 Storage Config
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().default('three-bugs-attachments'),
  R2_PUBLIC_DOMAIN: z.string().optional(),
  R2_ENDPOINT: z.string().optional(),
  R2_REGION: z.string().default('auto'),
  MAX_FILE_SIZE_BYTES: z.string().transform(Number).default('52428800'), // 50MB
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
  S3_ENDPOINT: z.string().optional(),
  S3_BUCKET: z.string().default('three-bugs-attachments'),
  S3_REGION: z.string().default('auto'),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
}).refine(
  (env) => {
    const settings = [
      env.PADDLE_API_KEY,
      env.PADDLE_WEBHOOK_SECRET,
      env.PADDLE_PRICE_STARTER,
      env.PADDLE_PRICE_PRO,
      env.PADDLE_PRICE_UNLIMITED,
    ];
    return settings.every(Boolean) || !settings.some(Boolean);
  },
  'Set all of PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET and the three PADDLE_PRICE_ settings, or none',
);

export type EnvConfig = z.infer<typeof envSchema>;

export const APP_CONSTANTS = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
  MAX_FILE_SIZE_BYTES: 50 * 1024 * 1024, // 50MB
  SUPPORTED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  SUPPORTED_DOCUMENT_TYPES: ['application/pdf', 'text/plain', 'application/json', 'video/mp4', 'application/zip'],
};
