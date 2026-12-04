<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { loginUser, registerUser } from '../api/auth'
import { setCurrentUser } from '../stores/auth'

const router = useRouter()

/**
 * 固定种子伪随机：让每颗星拥有独立的位置、漂移路径、周期与闪烁节奏，
 * 彼此不同步，形成无规则运动；种子固定则刷新后分布保持一致。
 */
let seed = 20261203
function rand(min, max) {
  seed = (seed * 16807) % 2147483647
  return min + (seed / 2147483647) * (max - min)
}

const STAR_COLORS = ['#ffffff', '#ffffff', '#e8f0ff', '#ffd4a3', '#b9d0ff']
const stars = Array.from({ length: 30 }, (_, id) => ({
  id,
  // 每 5 颗里挑 1 颗作为亮星，带四芒星芒
  sparkle: id % 5 === 0,
  style: {
    left: `${rand(2, 98).toFixed(2)}%`,
    top: `${rand(2, 98).toFixed(2)}%`,
    '--size': `${(id % 5 === 0 ? rand(2, 3) : rand(1, 2.4)).toFixed(2)}px`,
    '--color': STAR_COLORS[Math.min(Math.floor(rand(0, STAR_COLORS.length)), STAR_COLORS.length - 1)],
    '--alpha': rand(0.55, 1).toFixed(2),
    '--x1': `${rand(-70, 70).toFixed(0)}px`,
    '--y1': `${rand(-55, 55).toFixed(0)}px`,
    '--x2': `${rand(-90, 90).toFixed(0)}px`,
    '--y2': `${rand(-70, 70).toFixed(0)}px`,
    '--x3': `${rand(-60, 60).toFixed(0)}px`,
    '--y3': `${rand(-80, 80).toFixed(0)}px`,
    '--drift-dur': `${rand(16, 42).toFixed(1)}s`,
    '--drift-delay': `${rand(-42, 0).toFixed(1)}s`,
    '--blink-dur': `${rand(1.8, 5.2).toFixed(1)}s`,
    '--blink-delay': `${rand(-5.2, 0).toFixed(1)}s`,
  },
}))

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
    <!-- 科幻动态背景：独立无规则漂移星点 / 极光光晕 / 透视网格 / 流星 -->
    <span
      v-for="star in stars"
      :key="star.id"
      class="bg-star"
      :class="{ 'has-sparkle': star.sparkle }"
      :style="star.style"
    />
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

.bg-star,
.bg-aurora,
.bg-grid,
.bg-meteor {
  position: fixed;
  pointer-events: none;
}

/* 每颗星独立漂移；星芯与星芒由伪元素单独闪烁，避免与漂移的 transform 冲突 */
.bg-star {
  width: var(--size);
  height: var(--size);
  will-change: transform;
  animation: wander var(--drift-dur) ease-in-out infinite;
  animation-delay: var(--drift-delay);
}

.bg-star::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: var(--color);
  box-shadow:
    0 0 5px 1px var(--color),
    0 0 12px 2px var(--color);
  animation: twinkle var(--blink-dur) ease-in-out infinite;
  animation-delay: var(--blink-delay);
}

/* 亮星的四芒星芒，随眨眼一起出现 */
.bg-star.has-sparkle::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 16px;
  height: 16px;
  margin: -8px 0 0 -8px;
  background:
    linear-gradient(to bottom, transparent, var(--color), transparent) center / 1px 100% no-repeat,
    linear-gradient(to right, transparent, var(--color), transparent) center / 100% 1px no-repeat;
  animation: sparkle var(--blink-dur) ease-in-out infinite;
  animation-delay: var(--blink-delay);
}

@keyframes wander {
  0% {
    transform: translate3d(0, 0, 0);
  }
  23% {
    transform: translate3d(var(--x1), var(--y1), 0);
  }
  51% {
    transform: translate3d(var(--x2), var(--y2), 0);
  }
  78% {
    transform: translate3d(var(--x3), var(--y3), 0);
  }
  100% {
    transform: translate3d(0, 0, 0);
  }
}

/* 短促脉冲：大部分时间微暗，骤然亮起再暗下，像星星眨眼 */
@keyframes twinkle {
  0%,
  100% {
    opacity: 0.14;
    transform: scale(0.7);
  }
  38% {
    opacity: var(--alpha);
    transform: scale(1.3);
  }
  52% {
    opacity: var(--alpha);
    transform: scale(1.3);
  }
  68% {
    opacity: 0.2;
    transform: scale(0.85);
  }
}

@keyframes sparkle {
  0%,
  100% {
    opacity: 0;
    transform: scale(0.4) rotate(0deg);
  }
  40%,
  58% {
    opacity: 0.7;
    transform: scale(1) rotate(45deg);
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
  .bg-star,
  .bg-star::after,
  .bg-star::before,
  .bg-aurora,
  .bg-grid,
  .bg-meteor {
    animation: none;
  }

  .bg-star::after {
    opacity: var(--alpha);
  }

  .bg-star.has-sparkle::before {
    opacity: 0.5;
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
  background: transparent;
  caret-color: var(--el-color-primary);
}

.login-card :deep(.el-input__inner::placeholder) {
  color: rgba(255, 255, 255, 0.32);
}

/**
 * 浏览器自动填充（Chrome/Safari）会注入浅色背景与深色文字，
 * 用大面积 inset 阴影覆盖其背景，同时把文字改回浅色，避免深色卡片里出现白块。
 */
.login-card :deep(.el-input__inner:-webkit-autofill),
.login-card :deep(.el-input__inner:-webkit-autofill:hover),
.login-card :deep(.el-input__inner:-webkit-autofill:focus) {
  -webkit-text-fill-color: #eef2f8 !important;
  -webkit-box-shadow: 0 0 0 1000px #131c32 inset;
  box-shadow: 0 0 0 1000px #131c32 inset;
  caret-color: var(--el-color-primary);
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
