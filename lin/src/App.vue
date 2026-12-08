<script setup>
import { ref } from 'vue'
import HelloWorld from './components/HelloWorld.vue'

const count = ref(0)
</script>

<template>
  <main class="app">
    <header class="hero">
      <span class="hero__badge">Vue 3 + Vite</span>
      <h1>你好，Vue 项目</h1>
      <p class="hero__description">
        这是一个开箱即用的基础模板。编辑 <code>src/App.vue</code> 即可开始你的开发。
      </p>
      <div class="hero__actions">
        <button class="button button--primary" type="button" @click="count++">
          点击次数：{{ count }}
        </button>
        <a class="button button--ghost" href="https://vuejs.org/" target="_blank" rel="noreferrer">
          查看 Vue 文档
        </a>
      </div>
    </header>

    <HelloWorld msg="从组件开始构建" />

    <footer class="footer">使用 Vue 3、Vite 与 script setup 构建</footer>
  </main>
</template>

<style scoped>
.app {
  width: min(1080px, 100% - 48px);
  margin: 0 auto;
  padding: 72px 0 40px;
}

.hero {
  text-align: center;
  margin-bottom: 40px;
}

.hero__badge {
  display: inline-block;
  margin-bottom: 20px;
  padding: 6px 14px;
  border: 1px solid rgba(66, 184, 131, 0.35);
  border-radius: 999px;
  background: rgba(66, 184, 131, 0.1);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #42b883;
}

h1 {
  margin: 0;
  font-size: clamp(38px, 6vw, 64px);
  line-height: 1.12;
  letter-spacing: -0.04em;
  background: linear-gradient(120deg, #ffffff 20%, #8be9c5 60%, #7aa2ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.hero__description {
  max-width: 560px;
  margin: 20px auto 0;
  font-size: 16px;
  line-height: 1.8;
  color: #9aa8c0;
}

.hero__actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 28px;
  flex-wrap: wrap;
}

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 22px;
  border-radius: 12px;
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease;
}

.button:hover {
  transform: translateY(-2px);
}

.button--primary {
  border: 1px solid transparent;
  background: linear-gradient(135deg, #42b883, #2d8f6a);
  color: #04150e;
  box-shadow: 0 10px 24px rgba(66, 184, 131, 0.25);
}

.button--ghost {
  border: 1px solid rgba(148, 163, 184, 0.28);
  color: #e8eefc;
  background: rgba(148, 163, 184, 0.06);
}

.button--ghost:hover {
  border-color: rgba(66, 184, 131, 0.5);
}

.footer {
  margin-top: 32px;
  text-align: center;
  font-size: 13px;
  color: #6b7a96;
}

@media (max-width: 640px) {
  .app {
    width: min(1080px, 100% - 32px);
    padding-top: 48px;
  }
}
</style>
