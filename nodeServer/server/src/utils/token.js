import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config } from '../config/index.js'
import { AppError } from './response.js'

// 登出后吊销的 token（演示用内存存储，生产环境建议用 Redis）
const revokedTokens = new Set()

export function signToken(user, type = 'access') {
  const expiresIn =
    type === 'refresh' ? config.jwt.refreshExpiresIn : config.jwt.accessExpiresIn
  return jwt.sign(
    {
      sub: user.id,
      username: user.username,
      role: user.role,
      type,
      jti: crypto.randomUUID(),
    },
    config.jwt.secret,
    { expiresIn }
  )
}

export function generateTokenPair(user) {
  return {
    accessToken: signToken(user, 'access'),
    refreshToken: signToken(user, 'refresh'),
  }
}

export function verifyToken(token, expectedType = 'access') {
  if (!token) {
    throw new AppError('未提供访问令牌', 401, 401)
  }
  try {
    const payload = jwt.verify(token, config.jwt.secret)
    if (payload.type !== expectedType) {
      throw new AppError('令牌类型不正确', 401, 401)
    }
    if (revokedTokens.has(payload.jti)) {
      throw new AppError('令牌已失效，请重新登录', 401, 401)
    }
    return payload
  } catch (err) {
    if (err instanceof AppError) throw err
    if (err.name === 'TokenExpiredError') {
      throw new AppError('登录已过期，请重新登录', 401, 401)
    }
    throw new AppError('无效的令牌', 401, 401)
  }
}

export function revokeToken(token) {
  try {
    const payload = jwt.decode(token)
    if (payload?.jti) revokedTokens.add(payload.jti)
  } catch {
    // 忽略无效 token
  }
}
