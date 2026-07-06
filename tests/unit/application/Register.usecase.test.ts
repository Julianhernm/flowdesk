import { RegisterUseCase } from '../../../src/application/auth/Register.usecase'
import { IUserRepository } from '../../../src/domain/repositories/IUserRepository'
import { ITokenRepository } from '../../../src/domain/repositories/ITokenRepository'
import { TokenService } from '../../../src/domain/service/TokenService'
import { ConflictError, NotFoundError } from '../../../src/shared/errors/AppError'
import { User } from '../../../generated/prisma/client'

// We mock the entire Prisma client module because RegisterUseCase
// uses `prisma.organization.findUnique` and `prisma.user.create` directly
jest.mock('@infrastructure/database/prisma/client', () => ({
  prisma: {
    organization: { findUnique: jest.fn() },
    user: { create: jest.fn() },
  },
}))

import { prisma } from '../../../src/infrastructure/database/prisma/client'

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1', organizationId: 'org-1', email: 'new@test.com',
    passwordHash: 'hash', name: 'New User', role: 'customer',
    isActive: true, createdAt: new Date(), updatedAt: new Date(),
    ...overrides,
  }
}

describe('RegisterUseCase', () => {
  let userRepo: jest.Mocked<IUserRepository>
  let tokenRepo: jest.Mocked<ITokenRepository>
  let tokenService: TokenService
  let useCase: RegisterUseCase

  beforeEach(() => {
    jest.clearAllMocks()
    userRepo = { findByEmail: jest.fn(), findById: jest.fn() }
    tokenRepo = {
      saveRefreshToken: jest.fn(),
      getRefreshToken: jest.fn(),
      deleteRefreshToken: jest.fn(),
    }
    tokenService = new TokenService()
    useCase = new RegisterUseCase(userRepo, tokenRepo, tokenService)
  })

  it('registers a new user correctly', async () => {
    ;(prisma.organization.findUnique as jest.Mock).mockResolvedValue({ id: 'org-1' })
    userRepo.findByEmail.mockResolvedValue(null)
    ;(prisma.user.create as jest.Mock).mockResolvedValue(buildUser())

    const result = await useCase.execute({
      organizationSlug: 'acme-corp',
      name: 'New User',
      email: 'new@test.com',
      password: 'Password123!',
      role: 'admin'
    })

    expect(result.user.email).toBe('new@test.com')
    expect(result.accessToken).toBeDefined()
    expect(result.refreshToken).toBeDefined()
  })

  it('throws NotFoundError if the organization does not exist', async () => {
    ;(prisma.organization.findUnique as jest.Mock).mockResolvedValue(null)

    await expect(
      useCase.execute({
        organizationSlug: 'does-not-exist',
        name: 'New User',
        email: 'new@test.com',
        password: 'Password123!',
        role: 'admin'
      })
    ).rejects.toThrow(NotFoundError)
  })

  it('throws ConflictError if the email is already registered in that organization', async () => {
    ;(prisma.organization.findUnique as jest.Mock).mockResolvedValue({ id: 'org-1' })
    userRepo.findByEmail.mockResolvedValue(buildUser())

    await expect(
      useCase.execute({
        organizationSlug: 'acme-corp',
        name: 'New User',
        email: 'existing@test.com',
        password: 'Password123!',
        role: 'admin'
      })
    ).rejects.toThrow(ConflictError)
  })
})
