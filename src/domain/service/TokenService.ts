// src/domain/services/TokenService.ts
import type { StringValue } from 'ms'
import jwt from 'jsonwebtoken'
import { config } from '@shared/config'
import { UnauthorizedError } from '@shared/errors/AppError'

export interface AccessTokenPayload {
  sub: string         // userId
  orgId: string       // organizationId
  role: 'admin' | 'agent' | 'customer'        // admin | agent | customer
  type: 'access'
}

export interface RefreshTokenPayload {
  sub: string
  type: 'refresh'
}

function isAccessPayload(payload: Omit<AccessTokenPayload, 'type'>): payload is AccessTokenPayload {
    return payload &&
        typeof payload.sub === 'string' &&
        typeof payload.orgId === 'string' &&
        typeof payload.role === 'string' 
}
export class TokenService {
  generateAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
    if(!isAccessPayload(payload)) {
        throw new UnauthorizedError('Invalid token structure')
    }
    return jwt.sign(
      { ...payload, type: 'access' },
      config.JWT_SECRET,
      { expiresIn: config.JWT_EXPIRES_IN as StringValue}
    )
  }

  generateRefreshToken(userId: string): string {
    return jwt.sign(
      { sub: userId, type: 'refresh' },
      config.REFRESH_SECRET,
      { expiresIn: config.REFRESH_EXPIRES_IN as StringValue}
    )
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const payload = jwt.verify(token, config.JWT_SECRET)
      if (typeof payload === 'string' || payload.type !== 'access') {
        throw new UnauthorizedError('Invalid token type')
      }
      return payload as AccessTokenPayload
    } catch {
      throw new UnauthorizedError('Invalid or expired access token')
    }
  }

  verifyRefreshToken(token: string): RefreshTokenPayload {
    try {
      const payload = jwt.verify(token, config.REFRESH_SECRET)
      if (typeof payload === 'string' || payload.type !== 'refresh') {
        throw new UnauthorizedError('Invalid token type')
      }
      return payload as RefreshTokenPayload
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token')
    }
  }

  // Convierte "7d", "15m" a segundos para el TTL de Redis
  getRefreshTokenTTL(): number {
    const raw = config.REFRESH_EXPIRES_IN
    const unit = raw.slice(-1)
    const value = parseInt(raw.slice(0, -1), 10)
    const multipliers: Record<string, number> = {
      s: 1, m: 60, h: 3600, d: 86400
    }
    return value * (multipliers[unit] ?? 1)
  }
}