import bcrypt from "bcryptjs";
import { prisma } from '@infrastructure/database/prisma/client'
import { IUserRepository } from "@domain/repositories/IUserRepository";
import { ITokenRepository } from "@domain/repositories/ITokenRepository";
import { TokenService } from "@domain/service/TokenService";
import { ConflictError, NotFoundError } from "@shared/errors/AppError";
import { config } from "@shared/config"
import { Role } from "generated/prisma";

interface RegisterInput {
    organizationSlug: string;
    name: string;
    email: string;
    password: string;
    role: Role
}

interface RegisterOutput {
    accessToken: string;
    refreshToken: string;
    user: {
        id: string;
        name: string;
        email: string;
        role: string;
    }
}

export class RegisterUseCase {
    constructor(
        private readonly userRepo: IUserRepository,
        private readonly tokenRepo: ITokenRepository,
        private readonly tokenService: TokenService,
    ) { }

    async execute(input: RegisterInput): Promise<RegisterOutput> {
        const org = await prisma.organization.findUnique({
            where: { slug: input.organizationSlug }
        })
        if (!org) throw new NotFoundError('Organization')

        const existing = await this.userRepo.findByEmail(org.id, input.email)
        if (existing) throw new ConflictError('Email already registered in this organization')

        const passwordHash = await bcrypt.hash(input.password, config.BCRYPT_ROUNDS)

        const user = await prisma.user.create({
            data: {
                organizationId: org.id,
                name: input.name,
                email: input.email,
                passwordHash,
                role: input.role
            }
        })

        const accessToken = this.tokenService.generateAccessToken({
            sub: user.id,
            orgId: user.organizationId,
            role: user.role
        })
        const refreshToken = this.tokenService.generateRefreshToken(user.id)
        const ttl = this.tokenService.getRefreshTokenTTL()
        await this.tokenRepo.saveRefreshToken(user.id, refreshToken, ttl)

        return {
            accessToken,
            refreshToken,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        }
    }
}