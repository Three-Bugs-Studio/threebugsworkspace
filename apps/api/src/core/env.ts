import { existsSync } from 'fs';
import { envSchema } from '@threebugs/config';

// Variables that are already set win over these files.
for (const file of ['.env', '../../.env.local', '../../.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export const env = envSchema.parse(process.env);
export const allowedOrigins = env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim());
