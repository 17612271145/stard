<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { loginUser, registerUser } from '../api/auth'
import { setCurrentUser } from '../stores/auth'

const router = useRouter()

const activeTab = ref('login')
const submitting = ref(false)

const loginFormRef = ref()
const registerFormRef = ref()

const loginForm = reactive({ username: '', password: '' })
const registerForm = reactive({ username: '', password: '', confirm: '' })

const usernameRules = [
  { required: true, message: '请输入用户名', trigger: 'blur' },
  { min: 3, max: 20, message: '用户名需为 3-20 个字符', trigger: 'blur' },
  {
    pattern: /^[\u4e00-\u9fa5a-zA-Z0-9_-]+$/,
    message: '仅支持中英文、数字、下划线与连字符',
    trigger: 'blur',
  },
]
const passwordRules = [
  { required: true, message: '请输入密码', trigger: 'blur' },
  { min: 6, message: '密码至少 6 位', trigger: 'blur' },
]

/** 登录：服务端通过 users.local 校验，成功后记录登录态并进入首页 */
async function handleLogin() {
  const valid = await loginFormRef.value.validate().catch(() => false)
  if (!valid || submitting.value) return

  submitting.value = true
  try {
    const { username } = await loginUser(loginForm.username, loginForm.password)
    setCurrentUser(username)
    ElMessage.success(`欢迎回来，${username}`)
    router.push('/')
  } catch (err) {
    ElMessage.error(err?.message || '登录失败')
  } finally {
    submitting.value = false
  }
}

/** 注册：写入服务端注册列表，成功后切回登录并回填用户名 */
async function handleRegister() {
  const valid = await registerFormRef.value.validate().catch(() => false)
  if (!valid || submitting.value) return

  submitting.value = true
  try {
    await registerUser(registerForm.username, registerForm.password)
    ElMessage.success('注册成功，请登录')
    loginForm.username = registerForm.username
    loginForm.password = ''
    registerForm.username = ''
    registerForm.password = ''
    registerForm.confirm = ''
    activeTab.value = 'login'
  } catch (err) {
    ElMessage.error(err?.message || '注册失败')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <!-- 科幻动态背景：视差星空 / 极光光晕 / 透视网格 / 流星 -->
    <div class="bg-stars stars-a" />
    <div class="bg-stars stars-b" />
    <div class="bg-aurora aurora-a" />
    <div class="bg-aurora aurora-b" />
    <div class="bg-grid" />
    <div class="bg-meteor meteor-a" />
    <div class="bg-meteor meteor-b" />

    <el-card shadow="always" class="login-card" :body-style="{ padding: '36px 32px 28px' }">
      <div class="login-brand">
        <img class="login-logo" src="/robot.svg" alt="机器人图标" />
        <h1 class="login-title">应用智能体开发</h1>
        <p class="login-sub">AI AGENT PRACTICE PLATFORM</p>
      </div>

      <el-tabs v-model="activeTab" stretch>
        <el-tab-pane label="登录" name="login">
          <el-form
            ref="loginFormRef"
            :model="loginForm"
            :rules="{ username: usernameRules, password: passwordRules }"
            label-position="top"
            size="large"
            @keyup.enter="handleLogin"
          >
            <el-form-item label="用户名" prop="username">
              <el-input v-model="loginForm.username" placeholder="请输入用户名" clearable />
            </el-form-item>
            <el-form-item label="密码" prop="password">
              <el-input
                v-model="loginForm.password"
                type="password"
                placeholder="请输入密码"
                show-password
              />
            </el-form-item>
            <el-button
              type="primary"
              class="submit-btn"
              :loading="submitting"
              @click="handleLogin"
            >
              登 录
            </el-button>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="注册" name="register">
          <el-form
            ref="registerFormRef"
            :model="registerForm"
            :rules="{
              username: usernameRules,
              password: passwordRules,
              confirm: [
                { required: true, message: '请再次输入密码', trigger: 'blur' },
                {
                  validator: (_rule, value, callback) =>
                    value === registerForm.password
                      ? callback()
                      : callback(new Error('两次输入的密码不一致')),
                  trigger: 'blur',
                },
              ],
            }"
            label-position="top"
            size="large"
            @keyup.enter="handleRegister"
          >
            <el-form-item label="用户名" prop="username">
              <el-input v-model="registerForm.username" placeholder="3-20 个字符" clearable />
            </el-form-item>
            <el-form-item label="密码" prop="password">
              <el-input
                v-model="registerForm.password"
                type="password"
                placeholder="至少 6 位"
                show-password
              />
            </el-form-item>
            <el-form-item label="确认密码" prop="confirm">
              <el-input
                v-model="registerForm.confirm"
                type="password"
                placeholder="再次输入密码"
                show-password
              />
            </el-form-item>
            <el-button
              type="primary"
              class="submit-btn"
              :loading="submitting"
              @click="handleRegister"
            >
              注 册
            </el-button>
          </el-form>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 24px;
  overflow: hidden;
  background: radial-gradient(120% 90% at 50% 0%, #16213e 0%, #0b1020 55%, #070a16 100%);
}

/* ============ 动态背景层（均不响应鼠标事件） ============ */

.bg-stars,
.bg-aurora,
.bg-grid,
.bg-meteor {
  position: fixed;
  pointer-events: none;
}

/* 两层星点做视差漂移 + 闪烁 */
.bg-stars {
  inset: 0;
  background-repeat: repeat;
}

.stars-a {
  background-image:
    radial-gradient(1.5px 1.5px at 12% 22%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 34% 64%, rgba(255, 255, 255, 0.9) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 58% 14%, rgba(255, 224, 178, 0.9) 50%, transparent 51%),
    radial-gradient(1px 1px at 74% 42%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 88% 76%, rgba(255, 255, 255, 0.7) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 44% 86%, rgba(178, 212, 255, 0.9) 50%, transparent 51%),
    radial-gradient(1px 1px at 8% 78%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 66% 58%, rgba(255, 255, 255, 0.8) 50%, transparent 51%);
  background-size: 520px 520px;
  animation:
    twinkle 3.6s ease-in-out infinite alternate,
    drift-a 90s linear infinite;
}

.stars-b {
  background-image:
    radial-gradient(1px 1px at 22% 34%, rgba(255, 255, 255, 0.6) 50%, transparent 51%),
    radial-gradient(1px 1px at 52% 8%, rgba(255, 255, 255, 0.5) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 82% 24%, rgba(255, 210, 160, 0.7) 50%, transparent 51%),
    radial-gradient(1px 1px at 92% 54%, rgba(255, 255, 255, 0.55) 50%, transparent 51%),
    radial-gradient(1px 1px at 30% 52%, rgba(160, 200, 255, 0.6) 50%, transparent 51%),
    radial-gradient(1px 1px at 6% 46%, rgba(255, 255, 255, 0.5) 50%, transparent 51%),
    radial-gradient(1px 1px at 62% 88%, rgba(255, 255, 255, 0.6) 50%, transparent 51%);
  background-size: 380px 380px;
  animation:
    twinkle 5.2s ease-in-out infinite alternate-reverse,
    drift-b 140s linear infinite;
}

@keyframes twinkle {
  from {
    opacity: 0.55;
  }
  to {
    opacity: 1;
  }
}

@keyframes drift-a {
  to {
    transform: translate3d(-90px, 48px, 0);
  }
}

@keyframes drift-b {
  to {
    transform: translate3d(70px, -40px, 0);
  }
}

/* 极光光晕：橙 + 蓝紫双团缓慢漂浮 */
.bg-aurora {
  width: 56vw;
  height: 56vw;
  border-radius: 50%;
  filter: blur(90px);
  opacity: 0.32;
}

.aurora-a {
  top: -22%;
  right: -12%;
  background: radial-gradient(circle, rgba(255, 106, 0, 0.55), transparent 68%);
  animation: float-a 18s ease-in-out infinite alternate;
}

.aurora-b {
  bottom: -28%;
  left: -16%;
  background: radial-gradient(circle, rgba(72, 118, 255, 0.5), transparent 68%);
  animation: float-b 24s ease-in-out infinite alternate;
}

@keyframes float-a {
  to {
    transform: translate(-9vw, 7vh) scale(1.18);
  }
}

@keyframes float-b {
  to {
    transform: translate(11vw, -9vh) scale(0.88);
  }
}

/* 底部透视网格：赛博感线框向观者流动 */
.bg-grid {
  left: -60%;
  right: -60%;
  bottom: -42%;
  height: 85%;
  background-image:
    linear-gradient(rgba(126, 162, 255, 0.16) 1px, transparent 1px),
    linear-gradient(90deg, rgba(126, 162, 255, 0.16) 1px, transparent 1px);
  background-size: 46px 46px;
  transform: perspective(620px) rotateX(63deg);
  transform-origin: top center;
  animation: grid-flow 5s linear infinite;
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 42%);
  mask-image: linear-gradient(to bottom, transparent, #000 42%);
}

@keyframes grid-flow {
  from {
    background-position: 0 0;
  }
  to {
    background-position: 0 46px;
  }
}

/* 流星：两道错峰划过 */
.bg-meteor {
  top: 14%;
  left: 68%;
  width: 150px;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.95));
  opacity: 0;
  animation: meteor 9s ease-in infinite;
}

.meteor-b {
  top: 32%;
  left: 30%;
  width: 110px;
  animation-delay: 4.5s;
  animation-duration: 11s;
}

@keyframes meteor {
  0% {
    transform: translate(0, 0) rotate(-32deg);
    opacity: 0;
  }
  4% {
    opacity: 1;
  }
  14% {
    transform: translate(-34vw, 24vh) rotate(-32deg);
    opacity: 0;
  }
  100% {
    transform: translate(-34vw, 24vh) rotate(-32deg);
    opacity: 0;
  }
}

/* 用户偏好减少动态时关闭所有动画 */
@media (prefers-reduced-motion: reduce) {
  .bg-stars,
  .bg-aurora,
  .bg-grid,
  .bg-meteor {
    animation: none;
  }
}

/* ============ 深色玻璃拟态卡片 ============ */

.login-card {
  position: relative;
  z-index: 1;
  width: 400px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(13, 20, 38, 0.72);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow:
    0 24px 80px rgba(0, 0, 0, 0.55),
    0 0 46px rgba(255, 106, 0, 0.14);

  /* 局部覆盖 Element Plus 变量，让表单组件适配深色卡片 */
  --el-bg-color: rgba(13, 20, 38, 0.72);
  --el-text-color-primary: #eef2f8;
  --el-text-color-regular: #b8c2d4;
  --el-text-color-secondary: #8a94a8;
  --el-text-color-placeholder: rgba(255, 255, 255, 0.32);
  --el-border-color: rgba(255, 255, 255, 0.16);
  --el-border-color-light: rgba(255, 255, 255, 0.1);
  --el-border-color-lighter: rgba(255, 255, 255, 0.08);
  --el-fill-color-blank: rgba(19, 28, 50, 0.9);
  --el-fill-color-light: rgba(255, 255, 255, 0.06);
  --el-disabled-bg-color: rgba(255, 255, 255, 0.04);
}

.login-card :deep(.el-card__body) {
  position: relative;
}

/* 输入框深色适配（不依赖变量覆盖，确保深色卡片内无白色块） */
.login-card :deep(.el-input__wrapper) {
  background: rgba(19, 28, 50, 0.9);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.16) inset;
}

.login-card :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}

.login-card :deep(.el-input__inner) {
  color: #eef2f8;
  caret-color: var(--el-color-primary);
}

.login-card :deep(.el-input__inner::placeholder) {
  color: rgba(255, 255, 255, 0.32);
}

.login-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-bottom: 18px;
  text-align: center;
}

.login-logo {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  filter: drop-shadow(0 0 14px rgba(255, 106, 0, 0.45));
}

.login-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #f2f5fa;
  letter-spacing: 1px;
}

.login-sub {
  margin: 0;
  font-size: 11px;
  color: #8a94a8;
  letter-spacing: 3px;
}

.submit-btn {
  width: 100%;
  margin-top: 4px;
}
</style>
