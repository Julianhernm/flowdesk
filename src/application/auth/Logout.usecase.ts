// src/application/auth/Logout.usecase.ts
import { ITokenRepository } from "@domain/repositories/ITokenRepository"

export class LogoutUseCase {
  constructor(private readonly tokenRepo: ITokenRepository) { }

  async execute(userId: string): Promise<void> {
    // Simply remove the refresh token from Redis
    // The access token will expire on its own in 15 minutes
    await this.tokenRepo.deleteRefreshToken(userId)
  }
}
