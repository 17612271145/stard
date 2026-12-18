import { computed, reactive } from 'vue'

const USERS_KEY = 'abac.auth.users'
const SESSION_KEY = 'abac.auth.session'

/** 读取本地用户表（演示用，真实项目请换成后端接口） */
function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function saveSession(session) {
  if (session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } else {
    localStorage.removeItem(SESSION_KEY)
  }
}

/** 使用 SHA-256 对密码做摘要，避免明文落盘 */
async function hashPassword(password) {
  const data = new TextEncoder().encode(`abac::${password}`)
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // 极少数非安全上下文下的兜底（不推荐用于生产）
  let hash = 5381
  for (const ch of data) hash = ((hash << 5) + hash + ch) >>> 0
  return `fallback:${hash.toString(16)}`
}

export const authState = reactive({
  users: loadUsers(),
  user: null,
  ready: false,
})

/** 当前登录用户（对外只暴露安全字段） */
export const currentUser = computed(() => {
  if (!authState.user) return null
  const { id, username, email, createdAt } = authState.user
  return { id, username, email, createdAt }
})

export const isAuthenticated = computed(() => Boolean(authState.user))

/** 应用启动时恢复会话 */
export function initAuth() {
  authState.users = loadUsers()
  const session = loadSession()
  if (session?.userId) {
    const found = authState.users.find((u) => u.id === session.userId)
    if (found) {
      authState.user = found
    } else {
      saveSession(null)
    }
  }
  authState.ready = true
  return authState.user
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  return `u_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

export function validateUsername(username) {
  if (!username) return '请输入用户名'
  if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]{3,20}$/.test(username)) {
    return '用户名需为 3-20 位字母、数字、下划线或中文'
  }
  return ''
}

export function validateEmail(email) {
  if (!email) return '请输入邮箱'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '邮箱格式不正确'
  return ''
}

export function validatePassword(password) {
  if (!password) return '请输入密码'
  if (password.length < 6) return '密码至少 6 位'
  if (password.length > 32) return '密码最多 32 位'
  return ''
}

/** 注册：用户名 / 邮箱均需唯一 */
export async function register({ username, email, password }) {
  const name = username.trim()
  const mail = email.trim().toLowerCase()

  const error =
    validateUsername(name) || validateEmail(mail) || validatePassword(password)
  if (error) throw new Error(error)

  const exists = authState.users.some(
    (u) => u.username.toLowerCase() === name.toLowerCase(),
  )
  if (exists) throw new Error('该用户名已被注册')

  if (authState.users.some((u) => u.email === mail)) throw new Error('该邮箱已被注册')

  const user = {
    id: makeId(),
    username: name,
    email: mail,
    passwordHash: await hashPassword(password),
    createdAt: new Date().toISOString(),
  }

  authState.users = [...authState.users, user]
  saveUsers(authState.users)

  // 注册成功后自动登录
  authState.user = user
  saveSession({ userId: user.id })
  return currentUser.value
}

/**
 * 登录：account 可以是用户名或邮箱
 */
export async function login({ account, password }) {
  const key = account.trim()
  if (!key) throw new Error('请输入用户名或邮箱')
  if (!password) throw new Error('请输入密码')

  const user = authState.users.find(
    (u) =>
      u.username.toLowerCase() === key.toLowerCase() || u.email === key.toLowerCase(),
  )
  if (!user) throw new Error('账号不存在，请先注册')

  const passwordHash = await hashPassword(password)
  if (passwordHash !== user.passwordHash) throw new Error('密码不正确')

  authState.user = user
  saveSession({ userId: user.id })
  return currentUser.value
}

export function logout() {
  authState.user = null
  saveSession(null)
}
