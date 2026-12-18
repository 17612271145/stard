<template>
  <main class="not-found">
    <h1>404</h1>
    <p>你访问的页面不存在或已被移除。</p>
    <router-link :to="{ name: 'home' }">返回首页</router-link>
  </main>
</template>

<style scoped>
.not-found {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 40px 20px;
  text-align: center;
}

.not-found h1 {
  font-size: 64px;
}
</style>
