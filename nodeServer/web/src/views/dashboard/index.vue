<template>
  <div>
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>欢迎回来，{{ userStore.userInfo?.nickname || userStore.userInfo?.username }}</span>
          <el-tag :type="userStore.userInfo?.role === 'admin' ? 'success' : 'info'" effect="plain">
            {{ userStore.userInfo?.role === 'admin' ? '管理员' : '普通用户' }}
          </el-tag>
        </div>
      </template>
      <p class="desc">
        这是一个基于 Node.js (Express + JWT) 与 Vue 3 (Vue Router + Pinia + Element Plus)
        搭建的前后端分离项目骨架，已包含完整的登录鉴权、令牌自动刷新与角色权限控制。
      </p>
    </el-card>

    <el-row :gutter="16" class="stats">
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="stat-title">当前账号</div>
          <div class="stat-value">{{ userStore.userInfo?.username }}</div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="stat-title">用户角色</div>
          <div class="stat-value">{{ userStore.userInfo?.role === 'admin' ? 'Admin' : 'User' }}</div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="stat-title">后端状态</div>
          <div class="stat-value status-ok">正常</div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="quick">
      <template #header>快速上手</template>
      <ol class="steps">
        <li>后端服务运行在 <code>http://localhost:3001</code>，默认账号 <code>admin / 123456</code></li>
        <li>前端开发服务运行在 <code>http://localhost:5173</code>，<code>/api</code> 请求自动代理到后端</li>
        <li>根目录执行 <code>npm run dev</code> 可同时启动前后端</li>
        <li>管理员可在「用户管理」中查看、新增、启停和删除用户</li>
      </ol>
    </el-card>
  </div>
</template>

<script setup>
import { useUserStore } from '@/store/user'

const userStore = useUserStore()
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
}
.desc {
  margin: 0;
  line-height: 1.8;
  color: #606266;
}
.stats {
  margin-top: 16px;
}
.stat-title {
  font-size: 13px;
  color: #909399;
}
.stat-value {
  margin-top: 10px;
  font-size: 24px;
  font-weight: 600;
  color: #303133;
}
.status-ok {
  color: #67c23a;
}
.quick {
  margin-top: 16px;
}
.steps {
  margin: 0;
  padding-left: 20px;
  line-height: 2.2;
  color: #606266;
}
code {
  padding: 2px 6px;
  background: #f5f7fa;
  border-radius: 4px;
  color: #e45555;
}
</style>
