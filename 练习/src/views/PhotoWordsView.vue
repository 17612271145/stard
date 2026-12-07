<script setup>
import { ref } from 'vue'
import { Camera } from '@element-plus/icons-vue'

/**
 * 拍照记单词（页面骨架，业务逻辑待补充）
 * 预期链路：
 * 1. 拍照 / 上传图片
 * 2. OCR 识别图片中的文字
 * 3. 提取英文单词，调用对话模型生成音标、释义与例句
 * 4. 存入生词本，支持复习
 */
const fileList = ref([])
</script>

<template>
  <div class="photo-words-page">
    <el-card shadow="never" class="upload-card">
      <template #header>
        <div class="card-head">
          <span class="page-title">拍照记单词</span>
          <el-tag size="small" type="info" effect="plain">逻辑待补充</el-tag>
        </div>
      </template>

      <p class="intro">
        拍摄或上传一张包含英文的图片，后续将自动识别其中的单词，并生成音标、释义与例句，形成可复习的生词本。
      </p>

      <el-upload
        v-model:file-list="fileList"
        class="uploader"
        action="#"
        drag
        accept="image/*"
        :auto-upload="false"
        :limit="1"
      >
        <el-icon class="upload-icon"><Camera /></el-icon>
        <div class="upload-text">将图片拖到此处，或<em>点击拍照 / 选择图片</em></div>
        <template #tip>
          <div class="upload-tip">支持 JPG、PNG、HEIC，单张不超过 10MB</div>
        </template>
      </el-upload>

      <div class="actions">
        <el-button type="primary" :icon="Camera" disabled>开始识别</el-button>
        <span class="actions-tip">图片识别与单词解析逻辑开发中</span>
      </div>
    </el-card>

    <section class="result">
      <el-empty description="识别出的单词与释义将展示在这里" :image-size="60" />
    </section>
  </div>
</template>

<style scoped>
.photo-words-page {
  width: 100%;
}

.upload-card {
  border-radius: 12px;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.page-title {
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.intro {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-muted);
}

.uploader :deep(.el-upload-dragger) {
  padding: 28px 20px;
  border-radius: 10px;
}

.upload-icon {
  font-size: 26px;
  color: var(--color-muted);
}

.upload-text {
  margin-top: 8px;
  font-size: 13px;
  color: #5c6b7a;
}

.upload-text em {
  font-style: normal;
  color: var(--color-primary);
}

.upload-tip {
  margin-top: 8px;
  font-size: 12px;
  color: #9aa3af;
}

.actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  flex-wrap: wrap;
}

.actions-tip {
  font-size: 12px;
  color: var(--color-muted);
}

.result {
  display: grid;
  place-items: center;
  min-height: 240px;
  margin-top: 20px;
  padding: 20px;
  background: var(--color-surface-soft);
  border-radius: 12px;
}
</style>
