<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Delete, Setting } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getProvider, hasApiKey, isCustomModelId, modelsLoading } from '../api/llm'
import {
  allProviders,
  configVersion,
  currentProviderId,
  deleteCustomModel,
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
      // 「自定义」只是新增入口，不参与模型选中态
      active: item.id !== 'custom' && item.id === currentProviderId.value,
      isImage: effective.type === 'image',
      // 所有已接入模型统一支持配置与删除
      removable: item.id !== 'custom',
      custom: isCustomModelId(item.id),
    }
  })
})

/** 卡片点击：「自定义」打开新增模型弹窗且不联动下拉，其余切换当前模型 */
function onCardClick(item) {
  if (item.id === 'custom') {
    openProviderConfig(item.id)
    return
  }
  setProviderId(item.id)
}

async function removeModel(item) {
  const tip = item.custom
    ? '删除后该模型记录将从服务端配置文件移除。'
    : '删除后将从模型列表隐藏，可在服务端 models.config.json 的 removed 中恢复。'
  try {
    await ElMessageBox.confirm(`确定删除「${item.name}」吗？${tip}`, '删除模型', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return // 取消删除
  }

  try {
    const result = await deleteCustomModel(item.id)
    if (!result.synced) {
      ElMessage.error('代理未启动，删除失败，请先执行 npm run dev')
      return
    }
    ElMessage.success(`已删除 ${item.name}`)
  } catch (err) {
    ElMessage.error(err?.message || '删除模型失败')
  }
}
</script>

<template>
  <article class="home">
    <h1>智能体开发实践</h1>
    <p class="intro">
      本项目是一个面向前端开发者的智能体应用实践平台：以 Vue 3 + Vite 构建交互界面，通过本地 Express 代理统一转发各家大模型 API，演示「一次性返回完整回复」「流式逐字输出」「文生图」与「文本转语音」四种调用形态。站点配备账号体系（注册信息写入服务端 users.local，登录按文件校验）；模型清单、配置与 API Key 全部由服务端管理，页面通过查询接口动态获取，可在界面上新增、配置、删除模型，并将所选模型同步应用到所有功能页。
    </p>

    <section class="models">
      <div class="section-head">
        <h2>已接入的大模型 API</h2>
        <span class="hint">点击卡片切换 · 齿轮配置 · 右下角删除 · 自定义卡片用于新增模型</span>
      </div>
      <el-alert
        v-if="!modelList.some((item) => item.removable)"
        title="暂无可用模型"
        description="模型列表由本地代理服务提供，请确认已执行 npm run dev 启动服务；若曾删除内置模型，可在 models.config.json 的 removed 中恢复。"
        type="warning"
        :closable="false"
        class="models-alert"
      />
      <div v-loading="modelsLoading" class="model-grid">
        <el-card
          v-for="item in modelList"
          :key="item.id"
          shadow="hover"
          class="model-chip"
          :class="{ active: item.active, 'no-config': item.id === 'custom' }"
          :body-style="{ padding: '14px' }"
          @click="onCardClick(item)"
        >
          <el-button
            v-if="item.id !== 'custom'"
            class="chip-config"
            text
            :icon="Setting"
            aria-label="配置该模型"
            @click.stop="openProviderConfig(item.id)"
          />
          <el-button
            v-if="item.removable"
            class="chip-delete"
            text
            :icon="Delete"
            aria-label="删除该模型"
            @click.stop="removeModel(item)"
          />
          <span class="chip-name">{{ item.name }}</span>
          <span class="chip-model">{{ item.model }}</span>
          <div class="chip-tags">
            <el-tag v-if="item.isImage" size="small" effect="plain" type="warning">文生图</el-tag>
            <el-tag size="small" effect="plain" :type="item.configured ? 'success' : 'info'">
              {{ item.configured ? '已配置' : '未配置' }}
            </el-tag>
          </div>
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
        <span class="entry-title">文本传输</span>
        <span class="entry-desc">请求经本地代理按当前模型转发，axios 一次性返回完整回复</span>
      </el-card>

      <el-card
        shadow="hover"
        class="entry"
        :body-style="{ padding: '24px' }"
        @click="router.push('/stream')"
      >
        <span class="entry-title">流式传输</span>
        <span class="entry-desc">请求经本地代理按当前模型转发，fetch 流式读取逐字输出</span>
      </el-card>
      <el-card
        shadow="hover"
        class="entry"
        :body-style="{ padding: '24px' }"
        @click="router.push('/image-gen')"
      >
        <span class="entry-title">文生图</span>
        <span class="entry-desc">输入提示词，经本地代理调用图像模型生成图片，点击可放大预览</span>
      </el-card>
      <el-card
        shadow="hover"
        class="entry"
        :body-style="{ padding: '24px' }"
        @click="router.push('/text-to-speech')"
      >
        <span class="entry-title">文本转语音</span>
        <span class="entry-desc">输入文本或声音描述，调用 Seed Audio 1.5 生成音频并在线播放</span>
      </el-card>
    </section>

    <section class="note">
      <el-alert title="开始之前" type="info" :closable="false">
        <p>1. 在项目根目录的 <code>.env.local</code> 中配置内置模型的 API Key（该文件已被 Git 忽略，Key 仅由代理服务持有，不会暴露到浏览器）：</p>
        <pre>VITE_DEEPSEEK_API_KEY=sk-xxxxxxxx
VITE_QWEN_API_KEY=
VITE_ZHIPU_API_KEY=
VITE_MOONSHOT_API_KEY=
VITE_OPENAI_API_KEY=
VITE_COGVIEW_API_KEY=</pre>
        <p>2. 执行 <code>npm run dev</code> 一条命令同时启动本地代理（<code>http://localhost:3000</code>）与前端（<code>http://localhost:5173</code>）；如需分别启动，可用 <code>npm run dev:server</code> 与 <code>npm run dev:web</code>。服务端基于 <code>node --watch</code> 启动：修改 <code>server.js</code> 自动重启，<code>.env.local</code> 变更热重载，无需手动重启。</p>
        <p>3. 页面模型列表来自服务端 <code>GET /api/models</code>：点击卡片切换模型，右上角齿轮配置或新增模型（信息写入 <code>models.config.json</code>，Key 写入 <code>.env.local</code>），右下角删除模型；内置模型删除后可在配置文件的 <code>removed</code> 中恢复。</p>
        <p>4. 访问任意页面会先进入登录页：注册的账号由服务端写入 <code>users.local</code>（密码经 scrypt 加盐哈希，不存明文），登录时按该文件校验；退出登录在顶栏右上角。</p>
      </el-alert>
    </section>
  </article>
</template>

<style scoped>
.home h1 {
  font-size: 26px;
  font-weight: 600;
  line-height: 1.4;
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

.chip-delete {
  position: absolute;
  bottom: 8px;
  right: 8px;
  width: 24px;
  height: 24px;
  padding: 0;
  font-size: 15px;
  color: var(--color-muted);
}

.chip-delete:hover {
  color: #f56c6c;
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

.model-chip.no-config .chip-name {
  padding-right: 0;
}

.chip-model {
  font-size: 12px;
  color: var(--color-muted);
  word-break: break-all;
}

.chip-tags {
  margin-top: auto;
  display: flex;
  gap: 6px;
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
