// src/presentation/middlewares/authenticate.ts

import { FastifyRequest, FastifyReply } from 'fastify'
import { TokenService } from '@domain/service/TokenService'
import { UnauthorizedError } from '@shared/errors/AppError'
import { RequestingUser } from '@domain/entities/RequestingUser'

// Extend the FastifyRequest type to enable autocomplete
declare module 'fastify' {
  interface FastifyRequest {
    user: RequestingUser
  }
}

const tokenService = new TokenService()

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const authHeader = request.headers.authorization

  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing authorization header')
  }

  const token = authHeader.slice(7)
  const payload = tokenService.verifyAccessToken(token)

  // Inject the user into the request so handlers can use it
  request.user = {
    id: payload.sub,
    orgId: payload.orgId,
    role: payload.role,
  }
}
