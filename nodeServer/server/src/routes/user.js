import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { authenticate, requireRole } from '../middleware/auth.js'
import { AppError, asyncHandler, success } from '../utils/response.js'
import { readUsers, toPublicUser, writeUsers } from '../utils/store.js'

const router = Router()

// 以下接口均需要登录且具备 admin 角色
router.use(authenticate, requireRole('admin'))

/** GET /api/users 用户列表 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
  const { keyword, page = 1, pageSize = 10 } = req.query
  let list = (await readUsers()).map(toPublicUser)
  if (keyword) {
    const kw = String(keyword).toLowerCase()
    list = list.filter(
      (item) =>
        item.username.toLowerCase().includes(kw) ||
        (item.nickname || '').toLowerCase().includes(kw)
    )
  }
  const total = list.length
  const p = Math.max(1, Number(page) || 1)
  const size = Math.max(1, Number(pageSize) || 10)
  success(res, { list: list.slice((p - 1) * size, p * size), total, page: p, pageSize: size })
  })
)

/** POST /api/users 新增用户 */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { username, password, nickname = '', role = 'user' } = req.body || {}
    if (!username || !password) {
      throw new AppError('用户名和密码不能为空', 400, 400)
    }
    if (String(password).length < 6) {
      throw new AppError('密码长度不能少于 6 位', 400, 400)
    }
    if (!['admin', 'user'].includes(role)) {
      throw new AppError('角色不合法', 400, 400)
    }
    const users = await readUsers()
    if (users.some((item) => item.username === String(username).trim())) {
      throw new AppError('用户名已存在', 409, 409)
    }
    const user = {
      id: String(Date.now()),
      username: String(username).trim(),
      password: bcrypt.hashSync(String(password), 10),
      nickname: String(nickname).trim() || String(username).trim(),
      role,
      status: 'active',
      createdAt: new Date().toISOString(),
    }
    users.push(user)
    await writeUsers(users)
    success(res, toPublicUser(user), '创建成功')
  })
)

/** PUT /api/users/:id 更新用户角色/状态 */
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { role, status, nickname } = req.body || {}
    const users = await readUsers()
    const index = users.findIndex((item) => item.id === req.params.id)
    if (index === -1) throw new AppError('用户不存在', 404, 404)
    if (users[index].id === req.user.id && (status === 'disabled' || (role && role !== 'admin'))) {
      throw new AppError('不能禁用或降级当前登录账号', 400, 400)
    }
    if (role !== undefined) {
      if (!['admin', 'user'].includes(role)) throw new AppError('角色不合法', 400, 400)
      users[index].role = role
    }
    if (status !== undefined) {
      if (!['active', 'disabled'].includes(status)) throw new AppError('状态不合法', 400, 400)
      users[index].status = status
    }
    if (nickname !== undefined) users[index].nickname = String(nickname).trim()
    await writeUsers(users)
    success(res, toPublicUser(users[index]), '更新成功')
  })
)

/** DELETE /api/users/:id 删除用户 */
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) {
      throw new AppError('不能删除当前登录账号', 400, 400)
    }
    const users = await readUsers()
    const index = users.findIndex((item) => item.id === req.params.id)
    if (index === -1) throw new AppError('用户不存在', 404, 404)
    const [removed] = users.splice(index, 1)
    await writeUsers(users)
    success(res, toPublicUser(removed), '删除成功')
  })
)

export default router
