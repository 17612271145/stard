<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Expand, Fold, Search } from '@element-plus/icons-vue'
import { hasApiKey } from './api/llm'
import {
  allProviders,
  currentProvider,
  currentProviderId,
  openProviderConfig,
  setProviderId,
} from './stores/model'
import ModelConfigDialog from './components/ModelConfigDialog.vue'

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

const selectedProvider = computed({
  get: () => currentProviderId.value,
  set: (id: string) => setProviderId(id),
})
</script>

<template>
  <div class="layout">
    <!-- 左侧菜单 -->
    <aside class="sidebar" :class="{ open: sidebarOpen, collapsed: collapsed }">
      <div class="brand">
        <span class="brand-mark">AI</span>
        <span class="brand-name">应用智能体开发</span>
      </div>

      <div class="course">
        <h2 class="course-title">智能体开发实践</h2>
        <p class="course-sub">周亮 · 上海东普科技 高级前端研发 · 12年前端研发经验</p>
      </div>

      <div class="search">
        <el-input v-model="keyword" placeholder="搜索菜单内容" clearable :prefix-icon="Search" />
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
    <div class="content" :class="{ collapsed: collapsed }">
      <header class="topbar">
        <el-button
          class="menu-toggle"
          text
          :icon="collapsed ? Expand : Fold"
          aria-label="折叠或展开左侧菜单"
          :aria-expanded="!collapsed"
          @click="toggleSidebar"
        />
        <span class="topbar-title">{{ pageTitle }}</span>

        <div class="topbar-right">
          <el-tooltip content="点击配置当前模型" placement="bottom">
            <el-tag
              class="key-status"
              :type="hasApiKey(currentProvider) ? 'success' : 'danger'"
              size="small"
              effect="plain"
              round
              @click="openProviderConfig(currentProviderId)"
            >
              {{ hasApiKey(currentProvider) ? '已配置' : '未配置' }}
            </el-tag>
          </el-tooltip>
          <label class="model-picker">
            <span>模型</span>
            <el-select v-model="selectedProvider" class="model-select" placeholder="选择模型">
              <el-option
                v-for="item in allProviders"
                :key="item.id"
                :label="item.name"
                :value="item.id"
              />
            </el-select>
          </label>
        </div>
      </header>

      <main class="page">
        <RouterView />
      </main>
    </div>

    <div v-if="sidebarOpen" class="overlay" @click="sidebarOpen = false" />

    <!-- 全局模型配置弹窗 -->
    <ModelConfigDialog />
  </div>
</template>

<style>
body {
  background: #fff;
  color: #2c3e50;
}

/* 左侧菜单折叠后，右侧内容铺满整个可用宽度 */
.content.collapsed .page {
  max-width: none;
}

.content.collapsed .chat-page,
.content.collapsed .stream {
  max-width: none;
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
  transition: transform 0.25s;
}

.sidebar.collapsed {
  transform: translateX(-100%);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 56px;
  padding: 0 20px;
  border-bottom: 1px solid #e8eaed;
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

.search :deep(.el-input__wrapper) {
  background: var(--color-surface-soft);
  border-radius: 8px;
  box-shadow: none;
}

.search :deep(.el-input__wrapper.is-focus) {
  background: #fff;
  box-shadow: 0 0 0 1px var(--color-primary) inset;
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
  transition: margin-left 0.25s;
}

.content.collapsed {
  margin-left: 0;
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
  width: 32px;
  height: 32px;
  padding: 0;
  font-size: 18px;
  color: var(--color-muted);
}

.topbar-title {
  font-size: 15px;
  font-weight: 600;
}

.topbar-right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 16px;
}

.key-status {
  cursor: pointer;
}

.model-picker {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--color-muted);
}

.model-select {
  width: 150px;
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
