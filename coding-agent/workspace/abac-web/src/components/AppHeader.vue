<script setup>
import { isAuthenticated, currentUser, logout } from '../stores/auth.js'
import { useRouter } from 'vue-router'

const router = useRouter()

async function onLogout() {
  logout()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <header class="app-header">
    <router-link class="brand" :to="{ name: 'home' }">
      <span class="brand-dot"></span>
      ABAC
    </router-link>

    <nav class="nav">
      <template v-if="isAuthenticated">
        <span class="nav-user" :title="currentUser?.email">{{ currentUser?.username }}</span>
        <button class="btn btn-ghost" type="button" @click="onLogout">退出</button>
      </template>
      <template v-else>
        <router-link :to="{ name: 'login' }">登录</router-link>
        <router-link :to="{ name: 'register' }">注册</router-link>
      </template>
    </nav>
  </header>
</template>

<style scoped>
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 24px;
  border-bottom: 1px solid var(--border);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 17px;
  color: var(--text-h);
  text-decoration: none;
}

.brand:hover {
  text-decoration: none;
}

.brand-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--accent);
}

.nav {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 15px;
}

.nav-user {
  color: var(--text-h);
  font-size: 14px;
}
</style>
