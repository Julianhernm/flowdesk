// src/presentation/middlewares/authorize.ts

import { FastifyRequest, FastifyReply } from 'fastify'
import { ForbiddenError } from '@shared/errors/AppError'
import { Role } from '../../../generated/prisma/client' 

// Returns a preHandler function that checks if the user's role is in the allowedRoles array
export function authorize(...allowedRoles: Role[]) {
  return async function (
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> {
    // authenticate() must have already run and injected the user into the request
    const userRole = request.user.role as Role

    if (!allowedRoles.includes(userRole)) {
      throw new ForbiddenError(
        `Role '${userRole}' is not allowed to perform this action`
      )
    }
  }
}