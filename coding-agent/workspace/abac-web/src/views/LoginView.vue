<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { login } from '../stores/auth.js'

const route = useRoute()
const router = useRouter()

const form = reactive({
  account: '',
  password: '',
})

const loading = ref(false)
const error = ref('')

const registered = route.query.registered === '1'

/** 只允许站内相对路径，避免开放重定向 */
function resolveRedirect() {
  const target = route.query.redirect
  if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
    return target
  }
  return ''
}

async function onSubmit() {
  error.value = ''
  loading.value = true
  try {
    const user = await login({ account: form.account, password: form.password })
    const redirect = resolveRedirect()
    await router.replace(redirect || { name: 'home' })
    return user
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录失败，请重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <header class="auth-head">
        <h1>欢迎回来</h1>
        <p>登录以继续使用 ABAC 控制台</p>
      </header>

      <p v-if="registered" class="alert alert-success">注册成功，请使用新账号登录。</p>
      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>

      <form class="auth-form" novalidate @submit.prevent="onSubmit">
        <div class="field">
          <label for="login-account">用户名或邮箱</label>
          <input
            id="login-account"
            v-model.trim="form.account"
            name="account"
            type="text"
            autocomplete="username"
            placeholder="请输入用户名或邮箱"
            :disabled="loading"
            required
          />
        </div>

        <div class="field">
          <label for="login-password">密码</label>
          <input
            id="login-password"
            v-model="form.password"
            name="password"
            type="password"
            autocomplete="current-password"
            placeholder="请输入密码"
            :disabled="loading"
            required
          />
        </div>

        <button class="btn" type="submit" :disabled="loading">
          {{ loading ? '登录中…' : '登录' }}
        </button>
      </form>

      <footer class="auth-foot">
        <span>还没有账号？</span>
        <router-link :to="{ name: 'register', query: route.query.redirect ? { redirect: route.query.redirect } : {} }">
          立即注册
        </router-link>
      </footer>
    </section>
  </main>
</template>

<style scoped>
.auth-page {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
}

.auth-card {
  width: 100%;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 32px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: var(--shadow);
}

.auth-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.auth-head p {
  font-size: 14px;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.auth-foot {
  font-size: 14px;
}

@media (max-width: 480px) {
  .auth-card {
    padding: 24px 20px;
  }
}
</style>
