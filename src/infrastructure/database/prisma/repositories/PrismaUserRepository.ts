import { User } from "../../../../../generated/prisma/client"
import { prisma } from "../client"
import { IUserRepository } from "@domain/repositories/IUserRepository"

export class PrismaUserRepository implements IUserRepository {
    async findByEmail(organizationId: string, email: string): Promise<User | null> {
        return prisma.user.findUnique({
            where: { organizationId_email: { organizationId, email}}
        })
    }

    async findById(id: string): Promise<User | null> {
        return prisma.user.findUnique({ where: {id}})
    }
}