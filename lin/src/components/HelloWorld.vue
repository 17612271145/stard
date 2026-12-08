<script setup>
defineProps({
  msg: {
    type: String,
    required: true,
  },
})

const features = [
  {
    id: '01',
    title: '响应式状态',
    description: '使用 ref 与 reactive 管理状态，模板自动更新。',
  },
  {
    id: '02',
    title: '单文件组件',
    description: '模板、逻辑与样式集中在 .vue 文件中，结构清晰。',
  },
  {
    id: '03',
    title: '极速构建',
    description: '基于 Vite 的即时启动与热更新，专注编写代码。',
  },
]
</script>

<template>
  <section class="card">
    <div class="card__heading">
      <span class="card__eyebrow">组件示例</span>
      <h2>{{ msg }}</h2>
    </div>

    <div class="grid">
      <article v-for="feature in features" :key="feature.id" class="tile">
        <span class="tile__id">{{ feature.id }}</span>
        <h3>{{ feature.title }}</h3>
        <p>{{ feature.description }}</p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.card {
  padding: 32px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 24px;
  background: rgba(17, 24, 44, 0.72);
  box-shadow: 0 24px 60px rgba(2, 6, 23, 0.35);
  backdrop-filter: blur(16px);
}

.card__heading {
  margin-bottom: 24px;
}

.card__eyebrow {
  display: inline-block;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #42b883;
}

h2 {
  margin: 0;
  font-size: 24px;
  letter-spacing: -0.02em;
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.tile {
  padding: 20px;
  border: 1px solid rgba(148, 163, 184, 0.12);
  border-radius: 16px;
  background: rgba(30, 41, 66, 0.55);
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.tile:hover {
  transform: translateY(-3px);
  border-color: rgba(66, 184, 131, 0.5);
}

.tile__id {
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 13px;
  color: #42b883;
}

h3 {
  margin: 14px 0 8px;
  font-size: 16px;
}

p {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: #9aa8c0;
}

@media (max-width: 720px) {
  .card {
    padding: 24px;
  }

  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
