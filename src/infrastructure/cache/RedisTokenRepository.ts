import { createClient } from "redis"
import { config } from "@shared/config"
import { logger } from "@shared/logger"
import { ITokenRepository } from "@domain/repositories/ITokenRepository"

let client: ReturnType<typeof createClient> | null = null

export async function getRedisClient() {
    if (!client) {
        client = createClient({
            socket: { host: config.REDIS_HOST, port: config.REDIS_PORT },
        })
        client.on('error', (err) => logger.error('Redis error', err))
        await client.connect()
        logger.info('Redis connected')
    }
    return client
}

export class RedisTokenRepository implements ITokenRepository {
    private readonly prefix = 'refresh_token:'

    private async getClient() {
        return getRedisClient()
    }

    async saveRefreshToken(userId: string, token: string, ttlSeconds: number): Promise<void> {
        const redis = await this.getClient()
        await redis.set(`${this.prefix}${userId}`, token, { EX: ttlSeconds })
    }

    async getRefreshToken(userId: string): Promise<string | null> {
        const redis = await this.getClient()
        return redis.get(`${this.prefix}${userId}`)
    }

    async deleteRefreshToken(userId: string): Promise<void> {
        const redis = await this.getClient()
        await redis.del(`${this.prefix}${userId}`)
    }
}