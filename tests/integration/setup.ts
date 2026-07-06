import { PrismaClient } from "../../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import path from "path";
import dotenv from "dotenv"

dotenv.config({path: path.resolve(__dirname, "../../.env.test")})

// Configure the driver adapter for the test database connection
const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL
})
export const testPrisma = new PrismaClient({
    adapter
})

export async function cleanDatabase(): Promise<void> {
    await testPrisma.auditLog.deleteMany()
    await testPrisma.message.deleteMany()
    await testPrisma.attachment.deleteMany()
    await testPrisma.ticket.deleteMany()
    await testPrisma.organization.deleteMany()
    await testPrisma.user.deleteMany()
}