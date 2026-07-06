import dotenv from "dotenv"
import { z } from 'zod'

dotenv.config()

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production'])
              .default('development'),
  PORT:     z.string().default('3000').transform(Number),

  DATABASE_URL: z.string().url(),

  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.string().default('6379').transform(Number),

  JWT_SECRET:         z.string().min(32),
  JWT_EXPIRES_IN:     z.string().default('15m'),
  REFRESH_SECRET:     z.string().min(32),
  REFRESH_EXPIRES_IN: z.string().default('7d'),

  MINIO_ENDPOINT:   z.string().default('localhost'),
  MINIO_PORT:       z.string().default('9000').transform(Number),
  MINIO_ACCESS_KEY: z.string(),
  MINIO_SECRET_KEY: z.string(),
  MINIO_BUCKET:     z.string().default('flowdesk'),

  BCRYPT_ROUNDS: z.string().default('12').transform(Number),
})


const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
    console.error('Invalid environment variable:')
    console.error(parsed.error.flatten().fieldErrors)
    process.exit(1)
}

export const config = parsed.data 

export type Config = typeof config