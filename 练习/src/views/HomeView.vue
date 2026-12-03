<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Setting } from '@element-plus/icons-vue'
import { getProvider, hasApiKey, modelsLoading } from '../api/llm'
import {
  allProviders,
  configVersion,
  currentProviderId,
  openProviderConfig,
  setProviderId,
} from '../stores/model'

const router = useRouter()

const modelList = computed(() => {
  void configVersion.value
  return allProviders.value.map((item) => {
    const effective = getProvider(item.id)
    return {
      id: item.id,
      name: item.name,
      model: effective.model || item.desc,
      configured: hasApiKey(effective),
      active: item.id === currentProviderId.value,
    }
  })
})
</script>

<template>
  <article class="home">
    <h1>智能体开发实践</h1>
    <p class="intro">
      早些年我的工作重心主要聚焦在传统前端领域：页面搭建、交互实现、工程化落地、性能优化、业务系统开发，都是围绕浏览器、组件库、前后端联调这些熟悉的前端范式展开。随着大模型与智能体技术的兴起，我也开始从前端视角，一步步切入智能体应用的开发实践。
    </p>

    <section class="models">
      <div class="section-head">
        <h2>已接入的大模型 API</h2>
        <span class="hint">点击卡片切换 · 齿轮配置（自定义保存后会新增一项）</span>
      </div>
      <el-alert
        v-if="!modelList.length"
        title="暂未获取到模型列表"
        description="模型列表由本地代理服务提供，请先执行 npm run dev 同时启动代理与前端，启动后自动加载。"
        type="warning"
        :closable="false"
        show-icon
        class="models-alert"
      />
      <div v-loading="modelsLoading" class="model-grid">
        <el-card
          v-for="item in modelList"
          :key="item.id"
          shadow="hover"
          class="model-chip"
          :class="{ active: item.active }"
          :body-style="{ padding: '14px' }"
          @click="setProviderId(item.id)"
        >
          <el-button
            class="chip-config"
            text
            :icon="Setting"
            aria-label="配置该模型"
            @click.stop="openProviderConfig(item.id)"
          />
          <span class="chip-name">{{ item.name }}</span>
          <span class="chip-model">{{ item.model }}</span>
          <el-tag class="chip-tag" size="small" effect="plain" :type="item.configured ? 'success' : 'info'">
            {{ item.configured ? '已配置' : '未配置' }}
          </el-tag>
        </el-card>
      </div>
    </section>

    <section class="entries">
      <el-card
        shadow="hover"
        class="entry"
        :body-style="{ padding: '24px' }"
        @click="router.push('/chat')"
      >
        <span class="entry-index">01</span>
        <span class="entry-title">文本传输</span>
        <span class="entry-desc">请求经本地代理按当前模型转发，axios 一次性返回完整回复</span>
        <el-button
          type="primary"
          plain
          class="entry-btn"
          :icon="ArrowRight"
          @click.stop="router.push('/chat')"
        >
          进入页面
        </el-button>
      </el-card>

      <el-card
        shadow="hover"
        class="entry"
        :body-style="{ padding: '24px' }"
        @click="router.push('/stream')"
      >
        <span class="entry-index">02</span>
        <span class="entry-title">流式传输</span>
        <span class="entry-desc">请求经本地代理按当前模型转发，fetch 流式读取逐字输出</span>
        <el-button
          type="primary"
          plain
          class="entry-btn"
          :icon="ArrowRight"
          @click.stop="router.push('/stream')"
        >
          进入页面
        </el-button>
      </el-card>
    </section>

    <section class="note">
      <el-alert title="开始之前" type="info" :closable="false" show-icon>
        <p>1. 在项目根目录的 <code>.env.local</code> 中配置各模型的 API Key（该文件已被 Git 忽略，Key 由代理服务持有，不会暴露到浏览器）：</p>
        <pre>VITE_DEEPSEEK_API_KEY=sk-xxxxxxxx
VITE_QWEN_API_KEY=
VITE_ZHIPU_API_KEY=
VITE_MOONSHOT_API_KEY=
VITE_OPENAI_API_KEY=</pre>
        <p>2. 启动本地模型代理服务（默认 <code>http://localhost:3000</code>），文本传输与流式传输的请求都由它按当前选中的模型转发：</p>
        <pre>node server.js</pre>
        <p>3. 另开一个终端启动前端 <code>npm run dev</code>。也可以点击卡片右上角的齿轮打开配置弹窗：内置模型可不传 Key（走服务端配置），自定义模型的接口地址、模型名与 API Key 会随请求传给代理转发。</p>
      </el-alert>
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

.models {
  margin-bottom: 36px;
}

.section-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 14px;
}

.section-head h2 {
  font-size: 18px;
  font-weight: 600;
}

.hint {
  font-size: 12px;
  color: var(--color-muted);
}

.model-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 12px;
}

.models-alert {
  margin-bottom: 12px;
}

.model-chip {
  border-radius: 10px;
  cursor: pointer;
}

.model-chip :deep(.el-card__body) {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  min-height: 92px;
}

.chip-config {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 24px;
  height: 24px;
  padding: 0;
  font-size: 15px;
  color: var(--color-muted);
}

.chip-config:hover {
  color: var(--color-primary);
}

.model-chip.active {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.chip-name {
  padding-right: 28px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.chip-model {
  font-size: 12px;
  color: var(--color-muted);
  word-break: break-all;
}

.chip-tag {
  margin-top: auto;
}

.entries {
  display: flex;
  gap: 20px;
  margin-bottom: 40px;
}

.entry {
  flex: 1;
  border-radius: 12px;
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
}

.entry :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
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

.entry-btn {
  margin-top: 8px;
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
