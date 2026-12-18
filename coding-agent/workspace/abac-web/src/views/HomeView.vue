<script setup>
import { useRouter } from 'vue-router'
import { currentUser, logout } from '../stores/auth.js'

const router = useRouter()

async function onLogout() {
  logout()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <main class="home">
    <section class="home-card">
      <h1>控制台</h1>
      <p class="home-sub">
        你好，<strong>{{ currentUser?.username }}</strong>，你已成功登录。
      </p>

      <dl class="profile">
        <div>
          <dt>用户名</dt>
          <dd>{{ currentUser?.username }}</dd>
        </div>
        <div>
          <dt>邮箱</dt>
          <dd>{{ currentUser?.email }}</dd>
        </div>
        <div>
          <dt>注册时间</dt>
          <dd>{{ new Date(currentUser?.createdAt).toLocaleString() }}</dd>
        </div>
      </dl>

      <button class="btn btn-ghost" type="button" @click="onLogout">退出登录</button>
    </section>
  </main>
</template>

<style scoped>
.home {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
}

.home-card {
  width: 100%;
  max-width: 520px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 32px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: var(--shadow);
}

.home-sub {
  font-size: 15px;
}

.profile {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  text-align: left;
}

.profile > div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--code-bg);
}

.profile dt {
  font-size: 13px;
  color: var(--text);
}

.profile dd {
  margin: 0;
  font-size: 14px;
  color: var(--text-h);
  word-break: break-all;
  text-align: right;
}

@media (max-width: 480px) {
  .home-card {
    padding: 24px 20px;
  }
}
</style>
