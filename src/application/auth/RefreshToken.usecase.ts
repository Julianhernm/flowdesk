// src/application/auth/RefreshToken.usecase.ts

import { ITokenRepository } from '@domain/repositories/ITokenRepository'
import { TokenService } from '@domain/service/TokenService'
import { IUserRepository } from '@domain/repositories/IUserRepository'
import { UnauthorizedError } from '@shared/errors/AppError'

interface RefreshTokenOutput {
    accessToken: string
    refreshToken: string
}

export class RefreshTokenUseCase {
    constructor(
        private readonly tokenRepo: ITokenRepository,
        private readonly userRepo: IUserRepository,
        private readonly tokenService: TokenService,
    ) { }

    async execute(incomingRefreshToken: string): Promise<RefreshTokenOutput> {
        // 1. Verify that the JWT of the refresh token is valid
        const payload = this.tokenService.verifyRefreshToken(incomingRefreshToken)

        // 2. Verify that the token matches the one stored in Redis
        //    If it doesn’t match, someone already used this token → possible theft
        const storedToken = await this.tokenRepo.getRefreshToken(payload.sub)
        if (!storedToken || storedToken !== incomingRefreshToken) {
            // Delete the stored token as a security measure
            await this.tokenRepo.deleteRefreshToken(payload.sub)
            throw new UnauthorizedError('Refresh token reuse detected')
        }

        // 3. Verify that the user is still active
        const user = await this.userRepo.findById(payload.sub)
        if (!user || !user.isActive) throw new UnauthorizedError('User not found')

        // 4. Rotation: generate new tokens and invalidate the previous one
        const newAccessToken = this.tokenService.generateAccessToken({
            sub: user.id,
            orgId: user.organizationId,
            role: user.role,
        })
        const newRefreshToken = this.tokenService.generateRefreshToken(user.id)

        const ttl = this.tokenService.getRefreshTokenTTL()
        await this.tokenRepo.saveRefreshToken(user.id, newRefreshToken, ttl)

        return { accessToken: newAccessToken, refreshToken: newRefreshToken }
    }

}