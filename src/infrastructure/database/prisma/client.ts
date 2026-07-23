import { PrismaClient, Prisma } from "../../../../generated/prisma/client"
import { PrismaPg } from '@prisma/adapter-pg'
import { logger } from '@shared/logger'
import "dotenv/config"
import { config } from "@shared/config"


const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined
}

const adapter = new PrismaPg({ connectionString: config.DATABASE_URL})

const prismaClient = new PrismaClient({
    adapter,
    log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
    ]
})

export const prisma: PrismaClient<Prisma.PrismaClientOptions, 'query' | 'error'> =
    globalForPrisma.prisma ?? prismaClient

// En desarrollo, loggeamos las queries lentas (> 200ms)
if (process.env.NODE_ENV === 'development') {
    prisma.$on("query", (e: any) => {
        if (e.duration > 200) {
            logger.warn({
                message: 'Slow query detected',
                duration: `${e.duration}ms`,
                query: e.query,
            })
        }
    })
}

prisma.$on('error', (e: any) => {
    logger.error({ message: 'Prisma error', target: e.target })
    console.log("error here")
})

// En desarrollo, reutiliza la instancia entre hot reloads
if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prisma
}