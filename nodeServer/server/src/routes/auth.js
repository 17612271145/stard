import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { authenticate } from '../middleware/auth.js'
import { AppError, asyncHandler, success } from '../utils/response.js'
import { readUsers, toPublicUser, writeUsers } from '../utils/store.js'
import { generateTokenPair, revokeToken, verifyToken } from '../utils/token.js'

const router = Router()

/** POST /api/auth/login 登录 */
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { username, password } = req.body || {}
    if (!username || !password) {
      throw new AppError('请输入用户名和密码', 400, 400)
    }

    const user = (await readUsers()).find((item) => item.username === username.trim())
    if (!user || !(await bcrypt.compare(String(password), user.password))) {
      throw new AppError('用户名或密码错误', 401, 401)
    }
    if (user.status !== 'active') {
      throw new AppError('账号已被禁用，请联系管理员', 403, 403)
    }

    const tokens = generateTokenPair(user)
    success(res, { ...tokens, user: toPublicUser(user) }, '登录成功')
  })
)

/** POST /api/auth/register 注册（注册成功后自动登录，角色固定为普通用户） */
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { username, password, nickname } = req.body || {}
    const name = String(username || '').trim()
    const pwd = String(password || '')

    if (!/^[a-zA-Z0-9_]{3,20}$/.test(name)) {
      throw new AppError('用户名需为 3-20 位字母、数字或下划线', 400, 400)
    }
    if (pwd.length < 6) {
      throw new AppError('密码长度不能少于 6 位', 400, 400)
    }

    const users = await readUsers()
    if (users.some((item) => item.username === name)) {
      throw new AppError('用户名已存在', 409, 409)
    }

    const user = {
      id: String(Date.now()),
      username: name,
      password: bcrypt.hashSync(pwd, 10),
      nickname: String(nickname || '').trim() || name,
      role: 'user',
      status: 'active',
      createdAt: new Date().toISOString(),
    }
    users.push(user)
    await writeUsers(users)

    const tokens = generateTokenPair(user)
    success(res, { ...tokens, user: toPublicUser(user) }, '注册成功')
  })
)

/** POST /api/auth/refresh 刷新 accessToken */
router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body || {}
    const payload = verifyToken(refreshToken, 'refresh')
    const user = (await readUsers()).find((item) => item.id === payload.sub)
    if (!user || user.status !== 'active') {
      throw new AppError('用户不存在或已被禁用', 401, 401)
    }
    revokeToken(refreshToken)
    success(res, generateTokenPair(user), '令牌刷新成功')
  })
)

/** POST /api/auth/logout 登出（吊销当前令牌） */
router.post('/logout', authenticate, (req, res) => {
  revokeToken(req.accessToken)
  if (req.body?.refreshToken) revokeToken(req.body.refreshToken)
  success(res, null, '已退出登录')
})

/** GET /api/auth/me 获取当前登录用户信息 */
router.get('/me', authenticate, (req, res) => {
  success(res, toPublicUser(req.user))
})

/** PUT /api/auth/profile 修改个人资料 / 密码 */
router.put(
  '/profile',
  authenticate,
  asyncHandler(async (req, res) => {
    const { nickname, oldPassword, newPassword } = req.body || {}
    const users = await readUsers()
    const index = users.findIndex((item) => item.id === req.user.id)
    if (index === -1) throw new AppError('用户不存在', 404, 404)

    if (nickname !== undefined) {
      users[index].nickname = String(nickname).trim() || users[index].nickname
    }
    if (newPassword) {
      if (!oldPassword || !(await bcrypt.compare(String(oldPassword), users[index].password))) {
        throw new AppError('原密码不正确', 400, 400)
      }
      if (String(newPassword).length < 6) {
        throw new AppError('新密码长度不能少于 6 位', 400, 400)
      }
      users[index].password = bcrypt.hashSync(String(newPassword), 10)
    }
    await writeUsers(users)
    success(res, toPublicUser(users[index]), '资料更新成功')
  })
)

export default router
