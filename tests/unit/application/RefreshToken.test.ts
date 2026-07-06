import { RefreshTokenUseCase } from '../../../src/application/auth/RefreshToken.usecase'
import { ITokenRepository } from '../../../src/domain/repositories/ITokenRepository'
import { IUserRepository } from '../../../src/domain/repositories/IUserRepository'
import { TokenService } from '../../../src/domain/service/TokenService'
import { UnauthorizedError } from '../../../src/shared/errors/AppError'
import { User } from '../../../generated/prisma/client'

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1', organizationId: 'org-1', email: 'test@test.com',
    passwordHash: 'hash', name: 'Test User', role: 'agent',
    isActive: true, createdAt: new Date(), updatedAt: new Date(),
    ...overrides,
  }
}

describe('RefreshTokenUseCase', () => {
  let tokenRepo: jest.Mocked<ITokenRepository>
  let userRepo: jest.Mocked<IUserRepository>
  let tokenService: TokenService
  let useCase: RefreshTokenUseCase

  beforeEach(() => {
    tokenRepo = {
      saveRefreshToken: jest.fn(),
      getRefreshToken: jest.fn(),
      deleteRefreshToken: jest.fn(),
    }
    userRepo = { findByEmail: jest.fn(), findById: jest.fn() }
    tokenService = new TokenService()
    useCase = new RefreshTokenUseCase(tokenRepo, userRepo, tokenService)
  })

  it('rotates tokens correctly when the refresh token is valid', async () => {
    const user = buildUser()
    const validRefreshToken = tokenService.generateRefreshToken(user.id)

    tokenRepo.getRefreshToken.mockResolvedValue(validRefreshToken)
    userRepo.findById.mockResolvedValue(user)

    const result = await useCase.execute(validRefreshToken)

    expect(result.accessToken).toBeDefined()
    expect(result.refreshToken).toBeDefined()
    expect(tokenRepo.saveRefreshToken).toHaveBeenCalled()
  })

  it('throws UnauthorizedError with a malformed token', async () => {
    await expect(useCase.execute('invalid-token-not-jwt'))
      .rejects.toThrow(UnauthorizedError)
  })

  it('detects token reuse and deletes the stored one (stolen token)', async () => {
    const user = buildUser()
    const oldToken = tokenService.generateRefreshToken(user.id)

    // The token stored in Redis is DIFFERENT from the incoming one — someone already rotated it
    tokenRepo.getRefreshToken.mockResolvedValue('a-completely-different-token')

    await expect(useCase.execute(oldToken)).rejects.toThrow(UnauthorizedError)
    expect(tokenRepo.deleteRefreshToken).toHaveBeenCalledWith(user.id)
  })

  it('throws UnauthorizedError if there is no token stored in Redis', async () => {
    const user = buildUser()
    const token = tokenService.generateRefreshToken(user.id)

    tokenRepo.getRefreshToken.mockResolvedValue(null)

    await expect(useCase.execute(token)).rejects.toThrow(UnauthorizedError)
  })

  it('throws UnauthorizedError if the user no longer exists', async () => {
    const user = buildUser()
    const token = tokenService.generateRefreshToken(user.id)

    tokenRepo.getRefreshToken.mockResolvedValue(token)
    userRepo.findById.mockResolvedValue(null)

    await expect(useCase.execute(token)).rejects.toThrow(UnauthorizedError)
  })

  it('throws UnauthorizedError if the user is inactive', async () => {
    const user = buildUser({ isActive: false })
    const token = tokenService.generateRefreshToken(user.id)

    tokenRepo.getRefreshToken.mockResolvedValue(token)
    userRepo.findById.mockResolvedValue(user)

    await expect(useCase.execute(token)).rejects.toThrow(UnauthorizedError)
  })
})
