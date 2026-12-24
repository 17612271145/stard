<template>
  <div class="login-page">
    <div class="login-card">
      <div class="brand">
        <el-icon :size="30"><Moon /></el-icon>
        <h1>月影管理系统</h1>
        <p>Vue 3 + Node.js 前后端分离示例</p>
      </div>

      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @keyup.enter="handleLogin">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" size="large" placeholder="请输入用户名" :prefix-icon="User" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            size="large"
            type="password"
            show-password
            placeholder="请输入密码"
            :prefix-icon="Lock"
          />
        </el-form-item>
        <el-button type="primary" size="large" class="submit-btn" :loading="loading" @click="handleLogin">
          登 录
        </el-button>
      </el-form>

      <div class="footer">还没有账号？<router-link to="/register">立即注册</router-link></div>

      <el-alert
        class="tip"
        type="info"
        :closable="false"
        show-icon
        title="测试账号：admin / 123456（管理员） 或 demo / 123456（普通用户）"
      />
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Lock, User } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const formRef = ref()
const loading = ref(false)

const form = reactive({ username: 'admin', password: '123456' })
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

async function handleLogin() {
  await formRef.value.validate()
  loading.value = true
  try {
    await userStore.login({ ...form })
    ElMessage.success('登录成功')
    router.replace(route.query.redirect || '/dashboard')
  } catch {
    // 错误信息已由 axios 拦截器统一提示
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #1d2b64 0%, #f8cdda 100%);
}
.login-card {
  width: 420px;
  padding: 40px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.15);
}
.brand {
  text-align: center;
  margin-bottom: 30px;
  color: #303133;
}
.brand :deep(.el-icon) {
  color: #409eff;
  vertical-align: middle;
}
.brand h1 {
  margin: 10px 0 6px;
  font-size: 22px;
}
.brand p {
  margin: 0;
  font-size: 13px;
  color: #909399;
}
.submit-btn {
  width: 100%;
  margin-top: 8px;
}
.footer {
  margin-top: 16px;
  text-align: center;
  font-size: 13px;
  color: #606266;
}
.footer a {
  color: #409eff;
}
.tip {
  margin-top: 20px;
  font-size: 12px;
}
</style>
