<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'

const props = defineProps({
  brushSize: { type: Number, default: 14 },
  clearPercent: { type: Number, default: 55 },
  coverColor: { type: String, default: '#c9d0da' },
  hint: { type: String, default: '刮开查看信息' },
})

const wrapperRef = ref(null)
const canvasRef = ref(null)
let ctx = null
let drawing = false
let cleared = false
let resizeObserver = null

function paint() {
  const canvas = canvasRef.value
  const wrapper = wrapperRef.value
  if (!canvas || !wrapper) return
  const rect = wrapper.getBoundingClientRect()
  if (!rect.width || !rect.height) return

  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(rect.width * dpr)
  canvas.height = Math.round(rect.height * dpr)
  canvas.style.width = `${rect.width}px`
  canvas.style.height = `${rect.height}px`

  ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.scale(dpr, dpr)

  if (cleared) {
    ctx.clearRect(0, 0, rect.width, rect.height)
    return
  }

  const gradient = ctx.createLinearGradient(0, 0, rect.width, rect.height)
  gradient.addColorStop(0, lighten(props.coverColor, 14))
  gradient.addColorStop(0.5, props.coverColor)
  gradient.addColorStop(1, lighten(props.coverColor, 14))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, rect.width, rect.height)

  ctx.fillStyle = '#5b6472'
  ctx.font = '11px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(props.hint, rect.width / 2, rect.height / 2)
}

function lighten(hex, amount) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!m) return hex
  const adjust = (v) => Math.min(255, parseInt(v, 16) + amount).toString(16).padStart(2, '0')
  return `#${adjust(m[1])}${adjust(m[2])}${adjust(m[3])}`
}

function getPoint(event) {
  const rect = canvasRef.value.getBoundingClientRect()
  const source = event.touches?.[0] || event.changedTouches?.[0] || event
  return { x: source.clientX - rect.left, y: source.clientY - rect.top }
}

function erase(event) {
  if (!drawing || !ctx || cleared) return
  event.preventDefault()
  const { x, y } = getPoint(event)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.arc(x, y, props.brushSize, 0, Math.PI * 2)
  ctx.fill()
  checkCleared()
}

function checkCleared() {
  const canvas = canvasRef.value
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  let transparent = 0
  let sampled = 0
  for (let i = 3; i < pixels.length; i += 4 * 16) {
    sampled++
    if (pixels[i] < 40) transparent++
  }
  if (sampled && transparent / sampled >= props.clearPercent / 100) {
    cleared = true
    const rect = wrapperRef.value.getBoundingClientRect()
    ctx.clearRect(0, 0, rect.width, rect.height)
  }
}

function start(event) {
  if (cleared) return
  drawing = true
  erase(event)
}

function stop() {
  drawing = false
}

onMounted(async () => {
  await nextTick()
  paint()
  if (typeof ResizeObserver !== 'undefined' && wrapperRef.value) {
    resizeObserver = new ResizeObserver(() => paint())
    resizeObserver.observe(wrapperRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
})
</script>

<template>
  <div
    ref="wrapperRef"
    class="scratch-card"
    @mousedown="start"
    @mousemove="erase"
    @mouseup="stop"
    @mouseleave="stop"
    @touchstart="start"
    @touchmove="erase"
    @touchend="stop"
  >
    <div class="scratch-card__content"><slot /></div>
    <canvas ref="canvasRef" class="scratch-card__canvas" />
  </div>
</template>

<style scoped>
.scratch-card {
  position: relative;
  display: block;
  width: 100%;
  cursor: crosshair;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}

.scratch-card__canvas {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
</style>
