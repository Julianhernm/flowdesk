import bcrypt from "bcryptjs";
import { IUserRepository } from "@domain/repositories/IUserRepository";
import { ITokenRepository } from "@domain/repositories/ITokenRepository";
import { TokenService } from "@domain/service/TokenService";
import { UnauthorizedError } from "@shared/errors/AppError";

interface LoginIput {
    organizationSlug: string;
    email: string;
    password: string
}

interface LoginOutput {
    accessToken: string;
    refreshToken: string;
    user: {
        id: string;
        name: string;
        email: string;
        role: string;
    }
}

export class LoginUseCase {
    constructor(
        private readonly userRepo: IUserRepository,
        private readonly tokenRepo: ITokenRepository,
        private readonly tokenService: TokenService,
        private readonly orgRepo: { findBySlug(slug: string): Promise<{ id: string } | null> },
    ) { }

    async execute(input: LoginIput): Promise<LoginOutput> {
        const org = await this.orgRepo.findBySlug(input.organizationSlug)
        if (!org) throw new UnauthorizedError('Invalid credential')

        // 2. Search for the user — the error message is generic on purpose
        // We do not reveal whether the email exists or not (prevents user enumeration)
        const user = await this.userRepo.findByEmail(org.id, input.email)
        if (!user || !user.isActive) throw new UnauthorizedError('Invalid credential')

        const passwordValid = await bcrypt.compare(input.password, user.passwordHash)
        if (!passwordValid) throw new UnauthorizedError('Invalid credential')

        // 3. Tokens
        const accessToken = this.tokenService.generateAccessToken({
            sub: user.id,
            orgId: user.organizationId,
            role: user.role
        })
        const refreshToken = this.tokenService.generateRefreshToken(user.id)

        // 4. Redis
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