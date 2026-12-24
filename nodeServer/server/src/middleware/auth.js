import { AppError } from '../utils/response.js'
import { verifyToken } from '../utils/token.js'
import { readUsers } from '../utils/store.js'

/** 校验 Bearer accessToken，并加载当前用户 */
export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
    const payload = verifyToken(token, 'access')

    const user = (await readUsers()).find((item) => item.id === payload.sub)
    if (!user) {
      throw new AppError('用户不存在', 401, 401)
    }
    if (user.status !== 'active') {
      throw new AppError('账号已被禁用', 403, 403)
    }

    req.user = user
    req.accessToken = token
    next()
  } catch (err) {
    next(err)
  }
}

/** 角色鉴权：requireRole('admin') */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user?.role)) {
      return next(new AppError('没有权限执行此操作', 403, 403))
    }
    next()
  }
}
