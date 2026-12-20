import { z } from 'zod';

const EnvSchema = z.object({
  VITE_APP_NAME: z.string().min(1).default('Paydrop'),
  VITE_API_BASE_URL: z.string().min(1).default('/api/v1'),
  VITE_API_MODE: z.enum(['mock', 'http']).default('mock'),
  VITE_IDLE_TIMEOUT_MINUTES: z.coerce.number().int().min(1).max(240).default(30),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export const env: AppEnv = EnvSchema.parse({
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME,
  VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
  VITE_API_MODE: import.meta.env.VITE_API_MODE,
  VITE_IDLE_TIMEOUT_MINUTES: import.meta.env.VITE_IDLE_TIMEOUT_MINUTES,
});
