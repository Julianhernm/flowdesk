import { authorize } from '../../src/presentation/middlewares/authorize'
import { ForbiddenError } from '../../src/shared/errors/AppError'
import { FastifyRequest, FastifyReply } from 'fastify'

function buildRequest(role: string): FastifyRequest {
  return { user: { id: 'user-1', orgId: 'org-1', role } } as unknown as FastifyRequest
}

describe('authorize middleware', () => {
  const reply = {} as FastifyReply

  it('allows access if the role is in the allowed list', async () => {
    const middleware = authorize('admin', 'agent')
    const request = buildRequest('agent')

    await expect(middleware(request, reply)).resolves.toBeUndefined()
  })

  it('throws ForbiddenError if the role is not allowed', async () => {
    const middleware = authorize('admin')
    const request = buildRequest('customer')

    await expect(middleware(request, reply)).rejects.toThrow(ForbiddenError)
  })

  it('the error message includes the rejected role', async () => {
    const middleware = authorize('admin')
    const request = buildRequest('customer')

    await expect(middleware(request, reply)).rejects.toThrow(
      "Role 'customer' is not allowed to perform this action"
    )
  })
})
