// tests/integration/tickets.test.ts

import { buildApp } from '../../src/app'
import { testPrisma, cleanDatabase } from './setup'
import { FastifyInstance } from 'fastify'
import bcrypt from 'bcryptjs'

describe('Tickets API (integration)', () => {
  let app: FastifyInstance
  let customerToken: string
  let orgId: string

  beforeAll(async () => {
    const { fastify } = await buildApp()
    app = fastify
  })

  beforeEach(async () => {
    await cleanDatabase()

    const org = await testPrisma.organization.create({
      data: { name: 'Test Org', slug: 'test-org' },
    })
    orgId = org.id

    const passwordHash = await bcrypt.hash('Password123', 12)
    await testPrisma.user.create({
      data: {
        organizationId: org.id,
        email: 'customer@test.com',
        passwordHash,
        name: 'Test Customer',
        role: 'customer',
      },
    })

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        organizationSlug: 'test-org',
        email: 'customer@test.com',
        password: 'Password123',
      },
    })
    customerToken = JSON.parse(loginRes.body).data.accessToken
  })

  afterAll(async () => {
    await cleanDatabase()
    await app.close()
    await testPrisma.$disconnect()

    const { getRedisClient } = await import("../../src/infrastructure/cache/RedisTokenRepository")
    const redis = await getRedisClient()
    await redis.quit()
  })

  it('crea un ticket correctamente', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      headers: { authorization: `Bearer ${customerToken}` },
      payload: {
        title: 'Test ticket title',
        description: 'Test ticket description here',
        priority: 'high',
      },
    })

    expect(res.statusCode).toBe(201)
    const body = JSON.parse(res.body)
    expect(body.data.status).toBe('open')
    expect(body.data.priority).toBe('high')
  })

  it('rechaza crear ticket sin autenticación', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/tickets',
      payload: { title: 'Test ticket title', description: 'Test description' },
    })

    expect(res.statusCode).toBe(401)
  })

  it('un customer no puede ver tickets de otro customer', async () => {
    // Crear un segundo customer con su propio ticket
    const passwordHash = await bcrypt.hash('Password123', 12)
    const otherCustomer = await testPrisma.user.create({
      data: {
        organizationId: orgId,
        email: 'other@test.com',
        passwordHash,
        name: 'Other Customer',
        role: 'customer',
      },
    })

    const otherTicket = await testPrisma.ticket.create({
      data: {
        organizationId: orgId,
        createdById: otherCustomer.id,
        title: 'Other ticket',
        description: 'Belongs to another customer',
      },
    })

    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/tickets/${otherTicket.id}`,
      headers: { authorization: `Bearer ${customerToken}` },
    })

    // Debe ser 404, no 403 — por la decisión de diseño de la Fase 4
    expect(res.statusCode).toBe(404)
  })
})
