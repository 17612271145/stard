<script setup lang="ts">
import { currentProvider } from '../stores/model'
// 流式传输页面：逻辑待补充
</script>

<template>
  <main class="stream">
    <h1>流式传输</h1>

    <el-alert
      title="页面逻辑待补充"
      description="逐字输出、边生成边显示的逻辑将在后续接入"
      type="info"
      :closable="false"
      show-icon
    />

    <el-card shadow="never" class="current-model">
      <div class="model-row">
        当前模型
        <el-tag effect="plain" type="primary">{{ currentProvider.name }}</el-tag>
        <code>{{ currentProvider.model || '未设置' }}</code>
      </div>
    </el-card>
  </main>
</template>

<style scoped>
.stream {
  max-width: 760px;
  margin: 0;
  padding: 0;
}

h1 {
  font-size: 22px;
  font-weight: 600;
  margin-bottom: 16px;
}

.current-model {
  margin-top: 20px;
  border-radius: 10px;
}

.model-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--color-text);
}

.model-row code {
  padding: 2px 6px;
  color: #c7254e;
  background: #f9f2f4;
  border-radius: 4px;
}
</style>
