<script setup>
import { ref } from 'vue'
import { MagicStick } from '@element-plus/icons-vue'

// TODO: 文生图逻辑待补充（接口调用、结果渲染、参数校验等）
const prompt = ref('')
const size = ref('1024x1024')
const loading = ref(false)
const images = ref([])

function generate() {
  // TODO: 调用文生图接口，将生成结果写入 images
}
</script>

<template>
  <div class="image-gen-page">
    <!-- 提示词与参数 -->
    <el-card shadow="never" class="gen-card">
      <template #header>
        <div class="gen-head">
          <span class="gen-title">文生图</span>
        </div>
      </template>

      <el-input
        v-model="prompt"
        type="textarea"
        :rows="3"
        resize="none"
        placeholder="描述你想生成的图片内容，例如：一只在草地上奔跑的柯基，水彩风格"
      />

      <div class="gen-options">
        <el-select v-model="size" class="option" placeholder="图片尺寸">
          <el-option label="1024 × 1024" value="1024x1024" />
          <el-option label="768 × 512" value="768x512" />
          <el-option label="512 × 768" value="512x768" />
        </el-select>
        <el-button
          type="primary"
          :icon="MagicStick"
          :loading="loading"
          :disabled="!prompt.trim()"
          @click="generate"
        >
          {{ loading ? '生成中' : '生成图片' }}
        </el-button>
      </div>
    </el-card>

    <!-- 生成结果 -->
    <section class="result">
      <el-empty description="生成结果将展示在这里" :image-size="80" />
    </section>
  </div>
</template>

<style scoped>
.image-gen-page {
  width: 100%;
}

.gen-card {
  border-radius: 12px;
}

.gen-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.gen-title {
  font-size: 15px;
  font-weight: 600;
}

.gen-options {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
}

.option {
  width: 180px;
}

.result {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
  min-height: 320px;
  margin-top: 20px;
  padding: 24px;
  background: var(--color-surface-soft);
  border-radius: 12px;
  place-items: center;
}
</style>
