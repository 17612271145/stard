<script setup>
import { ref } from 'vue'
import { MagicStick } from '@element-plus/icons-vue'
import { currentProvider } from '../stores/model'

/** 页面骨架：合成逻辑待接入，参数区仅作交互占位 */
const text = ref('')
const voice = ref('')
const speed = ref('1.0')
</script>

<template>
  <div class="tts-page">
    <!-- 当前模型与合成参数（占位） -->
    <el-card shadow="never" class="model-card">
      <template #header>
        <div class="model-head">
          <span class="page-title">文本转语音</span>
          <el-tag size="small" type="warning" effect="plain" round>开发中</el-tag>
        </div>
      </template>

      <el-descriptions :column="1" size="small" border class="model-meta">
        <el-descriptions-item label="名称">{{ currentProvider.name || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="模型">{{ currentProvider.model || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="接口">{{ currentProvider.endpoint || '未设置' }}</el-descriptions-item>
      </el-descriptions>

      <div class="tts-options">
        <div class="option-item">
          <span class="option-label">音色</span>
          <el-select v-model="voice" class="option-select" placeholder="待接入" disabled />
        </div>
        <div class="option-item">
          <span class="option-label">语速</span>
          <el-select v-model="speed" class="option-select option-narrow" disabled>
            <el-option label="0.5x（慢速）" value="0.5" />
            <el-option label="1.0x（正常）" value="1.0" />
            <el-option label="1.5x（快速）" value="1.5" />
            <el-option label="2.0x（倍速）" value="2.0" />
          </el-select>
        </div>
        <div class="option-item">
          <span class="option-label">音量</span>
          <el-select v-model="speed" class="option-select option-narrow" disabled>
            <el-option label="偏低" value="0.5" />
            <el-option label="标准" value="1.0" />
            <el-option label="偏高" value="1.5" />
          </el-select>
        </div>
      </div>
    </el-card>

    <!-- 合成结果 -->
    <section class="result">
      <el-empty description="文本转语音功能开发中，合成结果将展示在这里" :image-size="60" />
    </section>

    <!-- 文本输入 -->
    <section class="composer">
      <el-input
        v-model="text"
        class="input"
        type="textarea"
        :rows="2"
        resize="none"
        placeholder="输入要转换为语音的文本（功能开发中）"
      />
      <el-tooltip content="功能开发中，敬请期待" placement="top">
        <el-button type="primary" class="send-btn" :icon="MagicStick" disabled>
          开始合成
        </el-button>
      </el-tooltip>
    </section>
  </div>
</template>

<style scoped>
.tts-page {
  width: 100%;
}

.model-card {
  border-radius: 12px;
}

.model-head {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}

.page-title {
  margin-right: auto;
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.model-meta {
  margin-bottom: 4px;
}

.model-meta :deep(.el-descriptions__label) {
  width: 70px;
}

.tts-options {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-top: 16px;
  flex-wrap: wrap;
}

.option-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.option-label {
  font-size: 13px;
  color: var(--color-muted);
}

.option-select {
  width: 200px;
}

.option-narrow {
  width: 150px;
}

/* 与对话页 conversation 同款结果容器 */
.result {
  display: grid;
  place-items: center;
  min-height: 280px;
  max-height: 46vh;
  overflow-y: auto;
  margin: 20px 0;
  padding: 20px;
  background: var(--color-surface-soft);
  border-radius: 12px;
}

/* 与对话页 composer 同款输入区 */
.composer {
  display: flex;
  gap: 12px;
  align-items: flex-end;
}

.input {
  flex: 1;
}

.send-btn {
  height: 52px;
}
</style>
