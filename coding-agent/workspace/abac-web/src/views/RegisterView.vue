<script setup>
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  register,
  validateEmail,
  validatePassword,
  validateUsername,
} from '../stores/auth.js'

const route = useRoute()
const router = useRouter()

const form = reactive({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
})

const loading = ref(false)
const error = ref('')
const touched = reactive({ username: false, email: false, password: false, confirmPassword: false })

const fieldErrors = computed(() => ({
  username: validateUsername(form.username.trim()),
  email: validateEmail(form.email.trim()),
  password: validatePassword(form.password),
  confirmPassword: form.confirmPassword
    ? form.confirmPassword === form.password
      ? ''
      : '两次输入的密码不一致'
    : '请再次输入密码',
}))

const isValid = computed(() => Object.values(fieldErrors.value).every((msg) => !msg))

async function onSubmit() {
  // 提交时把所有字段标记为已触碰，展示全部校验信息
  Object.keys(touched).forEach((key) => {
    touched[key] = true
  })
  if (!isValid.value) return

  error.value = ''
  loading.value = true
  try {
    await register({
      username: form.username,
      email: form.email,
      password: form.password,
    })
    // 注册即登录，直接进入受保护页面
    const redirect = route.query.redirect
    const target =
      typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
        ? redirect
        : null
    await router.replace(target || { name: 'home' })
  } catch (err) {
    error.value = err instanceof Error ? err.message : '注册失败，请重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <header class="auth-head">
        <h1>创建账号</h1>
        <p>注册后即可开始使用 ABAC 控制台</p>
      </header>

      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>

      <form class="auth-form" novalidate @submit.prevent="onSubmit">
        <div class="field">
          <label for="reg-username">用户名</label>
          <input
            id="reg-username"
            v-model.trim="form.username"
            name="username"
            type="text"
            autocomplete="username"
            placeholder="3-20 位字母、数字、下划线或中文"
            :disabled="loading"
            required
            @blur="touched.username = true"
          />
          <span v-if="touched.username && fieldErrors.username" class="hint error-text">
            {{ fieldErrors.username }}
          </span>
        </div>

        <div class="field">
          <label for="reg-email">邮箱</label>
          <input
            id="reg-email"
            v-model.trim="form.email"
            name="email"
            type="email"
            autocomplete="email"
            placeholder="name@example.com"
            :disabled="loading"
            required
            @blur="touched.email = true"
          />
          <span v-if="touched.email && fieldErrors.email" class="hint error-text">
            {{ fieldErrors.email }}
          </span>
        </div>

        <div class="field">
          <label for="reg-password">密码</label>
          <input
            id="reg-password"
            v-model="form.password"
            name="password"
            type="password"
            autocomplete="new-password"
            placeholder="至少 6 位"
            :disabled="loading"
            required
            @blur="touched.password = true"
          />
          <span v-if="touched.password && fieldErrors.password" class="hint error-text">
            {{ fieldErrors.password }}
          </span>
        </div>

        <div class="field">
          <label for="reg-confirm">确认密码</label>
          <input
            id="reg-confirm"
            v-model="form.confirmPassword"
            name="confirmPassword"
            type="password"
            autocomplete="new-password"
            placeholder="再次输入密码"
            :disabled="loading"
            required
            @blur="touched.confirmPassword = true"
          />
          <span v-if="touched.confirmPassword && fieldErrors.confirmPassword" class="hint error-text">
            {{ fieldErrors.confirmPassword }}
          </span>
        </div>

        <button class="btn" type="submit" :disabled="loading">
          {{ loading ? '注册中…' : '注册并登录' }}
        </button>
      </form>

      <footer class="auth-foot">
        <span>已有账号？</span>
        <router-link :to="{ name: 'login', query: route.query.redirect ? { redirect: route.query.redirect } : {} }">
          返回登录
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
  max-width: 440px;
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
  gap: 14px;
}

.auth-foot {
  font-size: 14px;
}

.error-text {
  color: var(--danger);
}

@media (max-width: 480px) {
  .auth-card {
    padding: 24px 20px;
  }
}
</style>
