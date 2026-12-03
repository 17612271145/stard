import axios from 'axios'

/** 本地代理服务地址（node server.js 启动），认证接口由服务端持有用户文件 */
const PROXY_BASE = import.meta.env.VITE_PROXY_BASE || 'http://localhost:3000'

function authError(err) {
  if (
    (err instanceof TypeError && /fetch/i.test(err.message || '')) ||
    err?.message === 'Network Error' ||
    err?.code === 'ECONNREFUSED'
  ) {
    return new Error(`无法连接本地代理服务（${PROXY_BASE}），请先在项目根目录执行 npm run dev`)
  }
  return new Error(err?.response?.data?.error || err?.message || '请求失败，请稍后重试')
}

/** 注册新用户（服务端写入 users.json 注册列表） */
export async function registerUser(username, password) {
  try {
    const { data } = await axios.post(`${PROXY_BASE}/api/auth/register`, { username, password })
    return data
  } catch (err) {
    throw authError(err)
  }
}

/** 登录（服务端通过 users.json 文件列表校验） */
export async function loginUser(username, password) {
  try {
    const { data } = await axios.post(`${PROXY_BASE}/api/auth/login`, { username, password })
    return data
  } catch (err) {
    throw authError(err)
  }
}
