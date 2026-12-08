<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowDown,
  Camera,
  ChatDotRound,
  Connection,
  Expand,
  Fold,
  House,
  Microphone,
  Picture,
  Search,
  SwitchButton,
  User,
} from '@element-plus/icons-vue'
import { hasApiKey } from './api/llm'
import { currentUser, clearCurrentUser } from './stores/auth'
import {
  allProviders,
  currentProvider,
  currentProviderId,
  openProviderConfig,
  setProviderId,
} from './stores/model'
import ModelConfigDialog from './components/ModelConfigDialog.vue'
import ScratchCard from './components/ScratchCard.vue'

const route = useRoute()
const router = useRouter()
const sidebarOpen = ref(false)
const collapsed = ref(false)
const keyword = ref('')

/** 登录页使用独立全屏布局，不渲染侧边栏与顶栏（URL 兜底防首屏导航未完成时闪现主布局） */
const isBareRoute = computed(
  () => route.meta.bare === true || window.location.pathname === '/login',
)

/** 退出登录：清除登录态后回到登录页（守卫也会兜底重定向） */
function handleLogout() {
  clearCurrentUser()
  router.push('/login')
}

/** 用户下拉命令 */
function handleUserCommand(command) {
  if (command === 'logout') handleLogout()
}

function toggleSidebar() {
  // 窄屏：控制抽屉展开；桌面：折叠/展开左侧菜单
  if (window.matchMedia('(max-width: 768px)').matches) {
    sidebarOpen.value = !sidebarOpen.value
  } else {
    collapsed.value = !collapsed.value
  }
}

/** 目录按章节分组：一级为分组名，二级为具体页面；后续可继续追加分组 */
const menuGroups = [
  {
    key: 'basic',
    title: '基础篇',
    items: [
      { path: '/', icon: House, title: '首页概览', desc: '项目说明与快捷入口' },
      { path: '/chat', icon: ChatDotRound, title: '文本传输', desc: '一次性返回完整回复' },
      { path: '/stream', icon: Connection, title: '流式传输', desc: '逐字输出，边生成边显示' },
      { path: '/image-gen', icon: Picture, title: '文生图', desc: '输入提示词生成图片' },
      {
        path: '/text-to-speech',
        icon: Microphone,
        title: '文本转语音',
        desc: '输入文本或声音描述生成音频',
      },
    ],
  },
  {
    key: 'practice',
    title: '实践篇',
    items: [
      {
        path: '/photo-words',
        icon: Camera,
        title: '拍照记单词',
        desc: '拍照识别图片中的单词',
      },
    ],
  },
]

/** 当前路由所属的分组（找不到时为空），用于高亮分组圆点 */
const activeGroupKey = computed(
  () =>
    menuGroups.find((group) => group.items.some((item) => item.path === route.path))
      ?.key || '',
)

/** 分组展开状态：默认只展开当前页所在分组 */
const groupOpen = ref({ basic: true, practice: false })

/** 手风琴：展开某组时收起其他组 */
function toggleGroup(key) {
  const next = !groupOpen.value[key]
  for (const group of menuGroups) {
    groupOpen.value[group.key] = false
  }
  groupOpen.value[key] = next
}

/** 切换页面时自动展开当前分组、收起其他分组 */
watch(
  () => route.path,
  () => {
    if (!activeGroupKey.value) return
    for (const group of menuGroups) {
      groupOpen.value[group.key] = group.key === activeGroupKey.value
    }
  },
  { immediate: true },
)

const filteredGroups = computed(() => {
  const key = keyword.value.trim()
  if (!key) return menuGroups
  return menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.title.includes(key) || item.desc.includes(key),
      ),
    }))
    .filter((group) => group.items.length > 0)
})

const pageTitle = computed(() => route.meta.title || '首页概览')

/**
 * 顶部下拉与首页「已接入的大模型 API」共用同一份接口数据（allProviders）。
 * 「自定义」只是首页配置弹窗的新增入口，不出现在模型选择里；所有模型统一切换。
 */
const modelOptions = computed(() =>
  allProviders.value
    .filter((item) => item.id !== 'custom')
    .map((item) => ({ id: item.id, label: item.name })),
)

const selectedProvider = computed({
  get: () => currentProviderId.value,
  set: (id) => setProviderId(id),
})
</script>

<template>
  <!-- 登录页使用独立全屏布局 -->
  <RouterView v-if="isBareRoute" />

  <div v-else class="layout">
    <!-- 左侧菜单 -->
    <aside class="sidebar" :class="{ open: sidebarOpen, collapsed: collapsed }">
      <div class="brand">
        <img class="brand-mark" src="/robot.svg" alt="机器人图标" />
        <span class="brand-name">应用智能体开发</span>
      </div>

      <div class="course">
        <h2 class="course-title">智能体开发实践</h2>
        <ScratchCard class="course-sub">
          <span>周亮 · 上海东普科技 高级前端研发 · 12年前端研发经验</span>
        </ScratchCard>
      </div>

      <div class="search">
        <el-input v-model="keyword" placeholder="搜索菜单内容" clearable :prefix-icon="Search" />
      </div>

      <p class="section-label">目录</p>
      <nav class="menu">
        <div v-for="group in filteredGroups" :key="group.key" class="menu-group">
          <button
            type="button"
            class="group-head"
            :aria-expanded="groupOpen[group.key]"
            @click="toggleGroup(group.key)"
          >
            <span class="group-dot" :class="{ active: group.key === activeGroupKey }" />
            <span class="group-title">{{ group.title }}</span>
            <el-icon class="group-arrow" :class="{ closed: !groupOpen[group.key] }">
              <ArrowDown />
            </el-icon>
          </button>

          <div v-show="groupOpen[group.key]" class="group-items">
            <RouterLink
              v-for="item in group.items"
              :key="item.path"
              :to="item.path"
              class="menu-item"
              :class="{ active: route.path === item.path }"
              @click="sidebarOpen = false"
            >
              <el-icon class="menu-icon"><component :is="item.icon" /></el-icon>
              <span class="menu-text">
                <span class="menu-title">{{ item.title }}</span>
                <span class="menu-desc">{{ item.desc }}</span>
              </span>
            </RouterLink>
          </div>
        </div>
        <p v-if="filteredGroups.length === 0" class="empty">没有匹配的菜单</p>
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
          <!-- 模型组：业务控件靠左，状态、标签、下拉统一收进一个容器 -->
          <div class="model-group">
            <el-tooltip
              :content="
                hasApiKey(currentProvider)
                  ? '已配置 · 点击配置当前模型'
                  : '未配置 · 点击设置 API Key'
              "
              placement="bottom"
            >
              <button
                type="button"
                class="model-status"
                @click="openProviderConfig(currentProviderId)"
              >
                <span class="status-dot" :class="{ off: !hasApiKey(currentProvider) }" />
                {{ hasApiKey(currentProvider) ? '已配置' : '未配置' }}
              </button>
            </el-tooltip>
            <span class="model-divider" />
            <span class="model-label">模型</span>
            <el-select v-model="selectedProvider" class="model-select" placeholder="选择模型">
              <el-option
                v-for="item in modelOptions"
                :key="item.id"
                :label="item.label"
                :value="item.id"
              />
            </el-select>
          </div>

          <span v-if="currentUser" class="topbar-divider" />

          <!-- 用户组：身份展示与退出操作收在最右端 -->
          <el-dropdown v-if="currentUser" trigger="click" @command="handleUserCommand">
            <button type="button" class="user-chip">
              <span class="user-avatar"><el-icon><User /></el-icon></span>
              <span class="user-name">{{ currentUser }}</span>
              <el-icon class="user-arrow"><ArrowDown /></el-icon>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout" :icon="SwitchButton">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <main class="page">
        <!-- KeepAlive 缓存各页面实例：切换菜单后对话、图片、语音等结果与输入不丢失 -->
        <RouterView v-slot="{ Component }">
          <KeepAlive>
            <component :is="Component" />
          </KeepAlive>
        </RouterView>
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
</style>

<style scoped>
.layout {
  display: flex;
  min-height: 100vh;
}

/* ============ 顶栏右侧：用户组 + 模型组 ============ */
.user-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 10px 0 5px;
  border: 1px solid var(--color-border, #e8eaed);
  border-radius: 999px;
  background: #fff;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background 0.2s;
}

.user-chip:hover {
  border-color: #ffc38f;
  background: #fff8f3;
}

.user-avatar {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--color-primary-soft, #fff3ea);
  color: var(--color-primary, #ff6a00);
  font-size: 14px;
}

.user-name {
  font-size: 13px;
  font-weight: 500;
  color: #2c3e50;
}

.user-arrow {
  font-size: 12px;
  color: #9aa3af;
}

.model-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 8px 0 4px;
  border: 1px solid var(--color-border, #e8eaed);
  border-radius: 10px;
  background: #fff;
  transition: border-color 0.2s;
}

.model-group:focus-within {
  border-color: var(--color-primary, #ff6a00);
}

.model-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font-size: 12px;
  color: #6b7686;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s;
}

.model-status:hover {
  background: #f6f7f9;
}

.status-dot {
  --dot-rgb: 64, 158, 255;
  position: relative;
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgb(var(--dot-rgb));
  box-shadow: 0 0 0 3px rgba(var(--dot-rgb), 0.12);
}

.status-dot.off {
  --dot-rgb: 245, 108, 108;
}

/* 双层错峰涟漪：光晕缓慢向外围扩散并淡出 */
.status-dot::before,
.status-dot::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1px solid rgba(var(--dot-rgb), 0.5);
  background: rgba(var(--dot-rgb), 0.15);
  pointer-events: none;
  animation: halo-spread 3.4s cubic-bezier(0.2, 0.6, 0.35, 1) infinite;
}

.status-dot::after {
  animation-delay: 1.7s;
}

@keyframes halo-spread {
  0% {
    transform: scale(1);
    opacity: 0.7;
  }
  100% {
    transform: scale(4.2);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .status-dot::before,
  .status-dot::after {
    animation: none;
    opacity: 0;
  }
}

.model-divider {
  width: 1px;
  height: 16px;
  background: #eef0f2;
}

.model-label {
  font-size: 12px;
  color: #9aa3af;
}

.model-group :deep(.el-select__wrapper) {
  min-height: 28px;
  padding: 0 4px;
  background: transparent;
  box-shadow: none !important;
}

.topbar-divider {
  width: 1px;
  height: 22px;
  background: #e8eaed;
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
  display: block;
  width: 28px;
  height: 28px;
  border-radius: 8px;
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

.menu-group {
  margin-bottom: 12px;
}

.group-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--color-muted);
  cursor: pointer;
  transition: background 0.2s;
}

.group-head:hover {
  background: var(--color-surface-soft);
}

.group-dot {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-primary);
  transition:
    background 0.2s,
    box-shadow 0.2s;
}

/* 当前页面所在的分组：圆点变为绿色 */
.group-dot.active {
  background: var(--color-success);
  box-shadow: 0 0 0 3px rgba(52, 168, 83, 0.15);
}

.group-title {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: #6b7686;
}

.group-arrow {
  margin-left: auto;
  font-size: 12px;
  color: #b0b7c3;
  transition: transform 0.2s;
}

.group-arrow.closed {
  transform: rotate(-90deg);
}

.group-items {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 6px;
  padding-left: 6px;
}

.menu-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  transition: background 0.2s;
}

.menu-item:hover {
  background: var(--color-surface-soft);
}

.menu-item.active {
  background: var(--color-primary-soft);
}

.menu-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 20px;
  border-radius: 0 3px 3px 0;
  background: var(--color-primary);
}

.menu-icon {
  flex-shrink: 0;
  font-size: 17px;
  color: #9aa3af;
}

.menu-item.active .menu-icon {
  color: var(--color-primary);
}

.menu-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.menu-title {
  font-size: 14px;
  font-weight: 500;
  color: #2c3e50;
}

.menu-item.active .menu-title {
  color: var(--color-primary);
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
  gap: 12px;
}

.model-select {
  width: 156px;
}

.page {
  padding: 24px 40px 64px;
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

  /* 窄屏：隐藏次要信息，保证模型选择器不被挤压 */
  .topbar-divider,
  .model-label,
  .model-divider {
    display: none;
  }

  .model-status {
    font-size: 0;
    padding: 0 6px;
  }

  .model-select {
    width: 130px;
  }
}
</style>
