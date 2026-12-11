<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{
  currentTime: number
  totalDuration: number
  started: boolean
}>()

const emit = defineEmits<{
  (event: 'updateTime', time: number): void
}>()

const intervalId = ref<number | null>(null)
const startTime = ref(0)

const safeDuration = computed(() =>
  Number.isFinite(props.totalDuration) ? Math.max(0, props.totalDuration) : 0,
)

// 从 0 到总时长，每 5 分钟一个刻度；不足 5 分钟的尾段也保留终点刻度
const timePoints = computed<number[]>(() => {
  const points: number[] = []
  for (let i = 0; i <= safeDuration.value; i += 5) {
    points.push(i)
  }
  const last = points[points.length - 1]
  if (last !== undefined && last < safeDuration.value) {
    points.push(safeDuration.value)
  }
  return points
})

// 计时时间可能是小数，因此高亮距离当前时间最近的刻度
const activePoint = computed(() => {
  const points = timePoints.value
  if (points.length === 0) return null
  return points.reduce((closest, point) =>
    Math.abs(point - props.currentTime) < Math.abs(closest - props.currentTime)
      ? point
      : closest,
  )
})

const indicatorTop = computed(() => {
  const duration = safeDuration.value
  if (duration <= 0 || !Number.isFinite(props.currentTime)) return '0%'
  const ratio = Math.min(Math.max(props.currentTime / duration, 0), 1)
  return `${ratio * 100}%`
})

const stopTimer = () => {
  if (intervalId.value !== null) {
    window.clearInterval(intervalId.value)
    intervalId.value = null
  }
}

const startTimer = () => {
  if (intervalId.value !== null) return

  // 从当前进度继续计时，而不是每次启动都从 0 开始
  startTime.value = Date.now() - props.currentTime * 60_000

  intervalId.value = window.setInterval(() => {
    const duration = safeDuration.value
    if (duration <= 0) {
      stopTimer()
      return
    }

    const elapsedMinutes = (Date.now() - startTime.value) / 60_000
    const newTime = Math.min(elapsedMinutes, duration)

    if (newTime !== props.currentTime) {
      emit('updateTime', newTime)
    }
    if (newTime >= duration) {
      stopTimer()
    }
  }, 1000)
}

watch(
  () => props.started,
  (started) => {
    if (started) {
      startTimer()
    } else {
      stopTimer()
    }
  },
  { immediate: true },
)

onBeforeUnmount(stopTimer)
</script>

<template>
  <div class="timeline-container">
    <div class="timeline">
      <div
        v-for="time in timePoints"
        :key="time"
        class="time-point"
        :class="{ active: time === activePoint }"
        @click="emit('updateTime', time)"
      >
        <div class="time-marker"></div>
        <div class="time-label">{{ time }}分钟</div>
      </div>
      <div
        class="current-time-indicator"
        :class="{ active: intervalId !== null }"
        :style="{ top: indicatorTop }"
      ></div>
    </div>
  </div>
</template>

<style scoped>
.timeline-container {
  width: 160px;
  height: 100%;
  padding: 20px 0;
  display: flex;
  justify-content: center;
  box-sizing: border-box;
}

.timeline {
  position: relative;
  height: 100%;
  width: 2px;
  background-color: #ddd;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.time-point {
  position: relative;
  height: 16px;
  display: flex;
  align-items: center;
  cursor: pointer;
}

.time-marker {
  width: 10px;
  height: 2px;
  background-color: #ddd;
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  transition: background-color 0.2s ease, width 0.2s ease, left 0.2s ease;
}

.time-label {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  color: #909399;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  transition: color 0.2s ease;
}

.time-point:hover .time-marker,
.time-point.active .time-marker {
  width: 14px;
  left: -6px;
  background-color: #409eff;
}

.time-point:hover .time-label,
.time-point.active .time-label {
  color: #409eff;
  font-weight: 600;
}

.current-time-indicator {
  position: absolute;
  left: -5px;
  z-index: 1;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background-color: #909399;
  transform: translateY(-50%);
  transition: top 0.3s linear, background-color 0.2s ease, box-shadow 0.2s ease;
}

.current-time-indicator.active {
  background-color: #409eff;
  box-shadow: 0 0 0 4px rgba(64, 158, 255, 0.18);
}
</style>
