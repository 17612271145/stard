<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const sidebarOpen = ref(false)
const collapsed = ref(false)
const keyword = ref('')

function toggleSidebar() {
  // 窄屏：控制抽屉展开；桌面：折叠/展开左侧菜单
  if (window.matchMedia('(max-width: 768px)').matches) {
    sidebarOpen.value = !sidebarOpen.value
  } else {
    collapsed.value = !collapsed.value
  }
}

const menus = [
  { path: '/', index: '00', title: '首页概览', desc: '项目说明与快捷入口' },
  { path: '/chat', index: '01', title: '文本传输', desc: '一次性返回完整回复' },
  { path: '/stream', index: '02', title: '流式传输', desc: '逐字输出，边生成边显示' },
]

const filteredMenus = computed(() => {
  const key = keyword.value.trim()
  return key ? menus.filter((item) => item.title.includes(key) || item.desc.includes(key)) : menus
})

const pageTitle = computed(() => (route.meta.title as string) || '首页概览')
</script>

<template>
  <div class="layout">
    <!-- 左侧菜单 -->
    <aside class="sidebar" :class="{ open: sidebarOpen }">
      <div class="brand">
        <span class="brand-mark">AI</span>
        <span class="brand-name">智能体应用实验台</span>
      </div>

      <div class="course">
        <h2 class="course-title">对话能力实践</h2>
        <p class="course-sub">周亮 · 上海东普科技 高级前端研发 · 12年前端研发经验</p>
      </div>

      <div class="search">
        <input v-model="keyword" class="search-input" placeholder="搜索菜单内容" />
        <span class="search-icon">⌕</span>
      </div>

      <p class="section-label">目录</p>
      <nav class="menu">
        <RouterLink
          v-for="item in filteredMenus"
          :key="item.path"
          :to="item.path"
          class="menu-item"
          :class="{ active: route.path === item.path }"
          @click="sidebarOpen = false"
        >
          <span class="menu-index">{{ item.index }}</span>
          <span class="menu-text">
            <span class="menu-title">{{ item.title }}</span>
            <span class="menu-desc">{{ item.desc }}</span>
          </span>
        </RouterLink>
        <p v-if="filteredMenus.length === 0" class="empty">没有匹配的菜单</p>
      </nav>

      <div class="sidebar-footer">智能体应用 API 演示项目</div>
    </aside>

    <!-- 右侧内容 -->
    <div class="content">
      <header class="topbar">
        <button class="menu-toggle" aria-label="切换菜单" @click="sidebarOpen = !sidebarOpen">
          ☰
        </button>
        <span class="topbar-title">{{ pageTitle }}</span>
      </header>

      <main class="page">
        <RouterView />
      </main>
    </div>

    <div v-if="sidebarOpen" class="overlay" @click="sidebarOpen = false" />
  </div>
</template>

<style>
body {
  background: #fff;
  color: #2c3e50;
}
</style>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
}

/* ============ 左侧菜单 ============ */
.sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 20;
  width: 260px;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-right: 1px solid #e8eaed;
  overflow-y: auto;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 20px;
  border-bottom: 1px solid #f0f1f3;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  background: #ff6a00;
  border-radius: 50%;
}

.brand-name {
  font-size: 15px;
  font-weight: 600;
}

.course {
  padding: 24px 20px 16px;
}

.course-title {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
}

.course-sub {
  margin-top: 6px;
  font-size: 12px;
  color: #9aa3af;
}

.search {
  position: relative;
  margin: 0 20px 24px;
}

.search-input {
  width: 100%;
  padding: 9px 32px 9px 12px;
  font-size: 13px;
  color: #2c3e50;
  background: #f6f7f9;
  border: 1px solid transparent;
  border-radius: 8px;
  outline: none;
}

.search-input:focus {
  background: #fff;
  border-color: #ff6a00;
}

.search-icon {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #9aa3af;
  font-size: 16px;
}

.section-label {
  padding: 0 20px 10px;
  font-size: 12px;
  font-weight: 600;
  color: #9aa3af;
  letter-spacing: 1px;
}

.menu {
  flex: 1;
  padding: 0 12px;
}

.menu-item {
  position: relative;
  display: flex;
  gap: 12px;
  padding: 12px;
  margin-bottom: 4px;
  border-radius: 8px;
  transition: background 0.2s;
}

.menu-item:hover {
  background: #f6f7f9;
}

.menu-item.active {
  background: #fff3ea;
}

.menu-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: #ff6a00;
}

.menu-index {
  font-size: 12px;
  color: #b0b7c3;
  line-height: 22px;
}

.menu-item.active .menu-index {
  color: #ff6a00;
}

.menu-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.menu-title {
  font-size: 14px;
  font-weight: 500;
  color: #2c3e50;
}

.menu-item.active .menu-title {
  color: #ff6a00;
  font-weight: 600;
}

.menu-desc {
  font-size: 12px;
  color: #9aa3af;
}

.empty {
  padding: 12px;
  font-size: 13px;
  color: #9aa3af;
}

.sidebar-footer {
  padding: 16px 20px;
  font-size: 12px;
  color: #b0b7c3;
  border-top: 1px solid #f0f1f3;
}

/* ============ 右侧内容 ============ */
.content {
  flex: 1;
  min-width: 0;
  margin-left: 260px;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 16px;
  height: 56px;
  padding: 0 32px;
  background: rgba(255, 255, 255, 0.95);
  border-bottom: 1px solid #e8eaed;
  backdrop-filter: blur(6px);
}

.menu-toggle {
  font-size: 18px;
  color: #7f8c9b;
  background: transparent;
  border: none;
  cursor: pointer;
}

.topbar-title {
  font-size: 15px;
  font-weight: 600;
}

.page {
  padding: 32px 40px 64px;
  max-width: 960px;
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 15;
  background: rgba(0, 0, 0, 0.35);
}

@media (max-width: 768px) {
  .sidebar {
    transform: translateX(-100%);
    transition: transform 0.25s;
  }

  .sidebar.open {
    transform: translateX(0);
  }

  .content {
    margin-left: 0;
  }

  .page {
    padding: 24px 20px 48px;
  }

  .topbar {
    padding: 0 20px;
  }
}
</style>
