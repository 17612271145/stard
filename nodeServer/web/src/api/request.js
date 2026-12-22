import axios from 'axios'
import { ElMessage } from 'element-plus'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from '@/utils/auth'

const request = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
})

let isRefreshing = false
let waitQueue = []

function flushQueue(error, token = '') {
  waitQueue.forEach((promise) => (error ? promise.reject(error) : promise.resolve(token)))
  waitQueue = []
}

/** 刷新令牌（多请求并发时只刷新一次） */
function refreshAccessToken() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return Promise.reject(new Error('无刷新令牌'))

  if (!isRefreshing) {
    isRefreshing = true
    return axios
      .post('/api/auth/refresh', { refreshToken }, { baseURL: '' })
      .then(({ data }) => {
        if (data.code !== 0) throw new Error(data.message || '刷新失败')
        setTokens(data.data.accessToken, data.data.refreshToken)
        flushQueue(null, data.data.accessToken)
        return data.data.accessToken
      })
      .catch((err) => {
        flushQueue(err)
        throw err
      })
      .finally(() => {
        isRefreshing = false
      })
  }
  return new Promise((resolve, reject) => {
    waitQueue.push({ resolve, reject })
  })
}

async function handleLogout() {
  clearTokens()
  const { useUserStore } = await import('@/store/user')
  useUserStore().logout()
  const router = await import('@/router')
  router.default.push({
    path: '/login',
    query: { redirect: router.default.currentRoute.value.fullPath },
  })
}

request.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

request.interceptors.response.use(
  async (response) => {
    const body = response.data
    if (body?.code === 0) return body.data

    // 401：尝试自动刷新令牌后重试一次
    if (body?.code === 401 && !response.config._retry && getRefreshToken()) {
      response.config._retry = true
      try {
        const token = await refreshAccessToken()
        response.config.headers.Authorization = `Bearer ${token}`
        return request(response.config)
      } catch {
        await handleLogout()
        ElMessage.error('登录已过期，请重新登录')
        return Promise.reject(body)
      }
    }

    ElMessage.error(body?.message || '请求失败')
    if (body?.code === 401) await handleLogout()
    return Promise.reject(body)
  },
  async (error) => {
    if (error.code === 'ECONNABORTED') {
      ElMessage.error('请求超时，请稍后重试')
    } else if (!error.response) {
      ElMessage.error('网络连接失败，请检查后端服务')
    }
    return Promise.reject(error)
  }
)

export default request
