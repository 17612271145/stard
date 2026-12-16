import { ref } from 'vue'

/** 当前登录用户（localStorage 持久化，刷新页面后保持登录态） */
const STORAGE_KEY = 'auth_user'

export const currentUser = ref(localStorage.getItem(STORAGE_KEY) || '')

export function setCurrentUser(username) {
  currentUser.value = username
  localStorage.setItem(STORAGE_KEY, username)
}

export function clearCurrentUser() {
  currentUser.value = ''
  localStorage.removeItem(STORAGE_KEY)
}
