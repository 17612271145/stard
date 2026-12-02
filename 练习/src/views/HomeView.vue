<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <article class="home">
    <h1>智能体应用对话能力实践</h1>
    <p class="intro">
      本项目演示智能体应用的两种对话调用方式。选择下方入口进入对应页面，
      也可以直接点击左侧菜单切换。
    </p>

    <section class="entries">
      <button class="entry" @click="router.push('/chat')">
        <span class="entry-index">01</span>
        <span class="entry-title">文本传输</span>
        <span class="entry-desc">一次性返回完整回复，使用 axios 发起普通 POST 请求</span>
        <span class="entry-action">进入页面 →</span>
      </button>

      <button class="entry" @click="router.push('/stream')">
        <span class="entry-index">02</span>
        <span class="entry-title">流式传输</span>
        <span class="entry-desc">逐字输出、边生成边显示，页面逻辑待后续补充</span>
        <span class="entry-action">进入页面 →</span>
      </button>
    </section>

    <section class="note">
      <h2>开始之前</h2>
      <p>在项目根目录的 <code>.env.local</code> 中配置 API Key，该文件已被 Git 忽略：</p>
      <pre>VITE_DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx</pre>
      <p>配置完成后执行 <code>npm run dev</code> 启动项目。</p>
    </section>
  </article>
</template>

<style scoped>
.home h1 {
  font-size: 26px;
  font-weight: 600;
  margin-bottom: 12px;
}

.intro {
  font-size: 15px;
  color: #7f8c9b;
  line-height: 1.8;
  margin-bottom: 32px;
}

.entries {
  display: flex;
  gap: 20px;
  margin-bottom: 40px;
}

.entry {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  padding: 24px;
  text-align: left;
  background: #fff;
  border: 1px solid #e8eaed;
  border-radius: 12px;
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
}

.entry:hover {
  border-color: #ff6a00;
  box-shadow: 0 6px 20px rgba(255, 106, 0, 0.12);
  transform: translateY(-2px);
}

.entry-index {
  font-size: 12px;
  font-weight: 600;
  color: #ff6a00;
}

.entry-title {
  font-size: 18px;
  font-weight: 600;
  color: #2c3e50;
}

.entry-desc {
  font-size: 13px;
  color: #7f8c9b;
  line-height: 1.7;
}

.entry-action {
  margin-top: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #ff6a00;
}

.note h2 {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 12px;
}

.note p {
  font-size: 14px;
  color: #5c6b7a;
  line-height: 1.8;
  margin-bottom: 12px;
}

.note code {
  padding: 2px 6px;
  font-size: 13px;
  color: #c7254e;
  background: #f9f2f4;
  border-radius: 4px;
}

.note pre {
  padding: 16px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #f8f8f2;
  background: #2c3e50;
  border-radius: 8px;
  overflow-x: auto;
}

@media (max-width: 640px) {
  .entries {
    flex-direction: column;
  }
}
</style>
