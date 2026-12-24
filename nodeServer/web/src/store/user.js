import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as authApi from '@/api/auth'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from '@/utils/auth'

export const useUserStore = defineStore('user', () => {
  const token = ref(getAccessToken())
  const refreshToken = ref(getRefreshToken())
  const userInfo = ref(null)

  function applyAuth(data) {
    setTokens(data.accessToken, data.refreshToken)
    token.value = data.accessToken
    refreshToken.value = data.refreshToken
    userInfo.value = data.user
    return data.user
  }

  async function login(credentials) {
    return applyAuth(await authApi.login(credentials))
  }

  async function register(credentials) {
    return applyAuth(await authApi.register(credentials))
  }

  async function loadUserInfo() {
    if (!token.value) return null
    userInfo.value = await authApi.getMe()
    return userInfo.value
  }

  async function logout() {
    try {
      if (refreshToken.value) await authApi.logout(refreshToken.value)
    } catch {
      // 令牌失效时忽略登出接口错误
    } finally {
      clearTokens()
      token.value = ''
      refreshToken.value = ''
      userInfo.value = null
    }
  }

  return { token, refreshToken, userInfo, login, register, loadUserInfo, logout }
})
