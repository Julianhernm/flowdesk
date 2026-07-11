# FlowDesk

A production-grade B2B SaaS support ticket management platform built with Node.js, TypeScript, and Clean Architecture.

[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)]()
[![Test Coverage](https://img.shields.io/badge/coverage-88%25-brightgreen)]()
[![Docker](https://img.shields.io/badge/docker-ready-blue)]()

## Overview

FlowDesk is a multi-tenant customer support platform where organizations manage support tickets through a complete lifecycle — from creation to resolution — with real-time updates, role-based access control, and full audit logging.

This project was built as a deep-dive into backend architecture patterns used in production SaaS systems: Clean Architecture, distributed job processing, WebSocket-based real-time features, and secure file handling.

## Features

- **Multi-tenant architecture** — organizations are fully isolated; users and tickets are scoped per tenant
- **JWT authentication** with rotating refresh tokens and reuse detection
- **Role-based access control** (admin / agent / customer) enforced at both middleware and use-case levels
- **Ticket lifecycle state machine** — `open → assigned → in_progress → resolved → closed`, with automatic SLA-based escalation
- **Real-time updates** via WebSockets (Socket.io) — live ticket status changes and message delivery, with internal-message isolation
- **Background job processing** with BullMQ — async emails, SLA escalation, retry with exponential backoff
- **File attachments** via MinIO/S3 — presigned URLs, MIME/size validation
- **Full audit trail** — every state-changing action is logged with before/after values
- **Rate limiting** — global + stricter limits on auth endpoints
- **75%+ test coverage** — unit tests with mocked dependencies + integration tests against a real database

## Architecture

FlowDesk follows Clean Architecture with strict dependency direction:
Presentation  →  Application  →  Domain
Infrastructure →  Application  →  Domain

The domain layer has zero external dependencies — no Fastify, no Prisma, no Redis. Business rules (like valid ticket status transitions) are enforced in domain value objects, making them testable in isolation and reusable across HTTP, WebSocket, and background-job contexts.
src/
├── domain/           # Entities, value objects, repository interfaces — pure business logic
├── application/       # Use cases — orchestrate domain logic, framework-agnostic
├── infrastructure/    # Prisma, Redis, BullMQ, Socket.io, MinIO — concrete implementations
└── presentation/       # Fastify routes, middleware, request/response handling

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js, TypeScript (strict mode) |
| HTTP Framework | Fastify |
| Database | PostgreSQL + Prisma ORM |
| Caching / Sessions | Redis |
| Background Jobs | BullMQ |
| Real-time | Socket.io |
| Object Storage | MinIO (S3-compatible) |
| Testing | Jest + Supertest |
| Containerization | Docker, multi-stage builds |

## Getting Started

### Prerequisites

- Docker and Docker Compose
- Node.js 22+ (for local development outside Docker)

### Run with Docker (recommended)

\`\`\`bash
git clone https://github.com/Julianhernm/flowdesk.git
cd flowdesk

cp .env.example .env
# Generate secrets:
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

docker-compose up -d --build
docker-compose exec app npx prisma migrate deploy
docker-compose exec app npx prisma db seed
\`\`\`

The API is now running at `http://localhost:3000`. Interactive API docs at `http://localhost:3000/docs`.

### Run locally for development

\`\`\`bash
npm install
npm run db:up          # starts Postgres, Redis, MinIO only
npm run db:migrate
npm run db:seed
npm run dev
\`\`\`

## Seeded Test Accounts

| Email | Password | Role |
|-------|----------|------|
| admin@gmail.com | Password123 | admin |
| agent@gmail.com | Password123 | agent |
| customer@gmail.com | Password123 | customer |

Organization slug: `acme-corp`

## Testing

\`\`\`bash
npm test                  # run all tests
npm run test:coverage     # with coverage report
\`\`\`

## API Documentation

Full interactive API documentation (Swagger UI) is available at `/docs` once the server is running. A Postman collection is also available in [`/docs/flowdesk.postman_collection.json`](./docs/flowdesk.postman_collection.json).

## Key Design Decisions

- **Tenant-scoped uniqueness**: emails are unique per organization, not globally — the same email can belong to different organizations.
- **404 over 403 for cross-tenant access**: when a user attempts to access a resource outside their permission scope, the API returns `404 Not Found` rather than `403 Forbidden`, avoiding resource existence leakage.
- **Refresh token rotation**: each refresh invalidates the previous token; reuse of an old token is treated as a potential theft signal and revokes the session.
- **Audit logging never blocks the main flow**: if writing an audit log entry fails, the triggering operation still succeeds — audit failures are logged separately for monitoring.

## License

MIT