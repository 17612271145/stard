<script setup>
import { computed, ref } from 'vue'
import { Delete, Download, MagicStick } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { currentProvider, currentProviderId } from '../stores/model'
import { generateSpeech } from '../api/llm'

/**
 * 音色分组：全部取自官方「豆包语音合成模型 2.0 音色列表」，
 * 经服务端以 speaker://<ID> 作为参考音色传给 Seed Audio 1.5；
 * 'auto' 表示不指定，也支持在输入框手动填入任意 speaker ID。
 */
const VOICE_AUTO = 'auto'
const voiceGroups = [
  {
    label: '默认',
    options: [{ label: '不指定（模型自动）', value: VOICE_AUTO }],
  },
  {
    label: '通用女声',
    options: [
      { label: 'Vivi 2.0 · 多语种', value: 'zh_female_vv_uranus_bigtts' },
      { label: '小何 2.0 · 自然亲切', value: 'zh_female_xiaohe_uranus_bigtts' },
      { label: '团子 2.0', value: 'zh_female_tuanzi_uranus_bigtts' },
      { label: '清新女声 2.0', value: 'zh_female_qingxinnvsheng_uranus_bigtts' },
      { label: '甜美小源 2.0', value: 'zh_female_tianmeixiaoyuan_uranus_bigtts' },
      { label: '甜美桃子 2.0', value: 'zh_female_tianmeitaozi_uranus_bigtts' },
      { label: '爽快思思 2.0', value: 'zh_female_shuangkuaisisi_uranus_bigtts' },
      { label: '邻家女孩 2.0', value: 'zh_female_linjianvhai_uranus_bigtts' },
      { label: '知性女声 2.0', value: 'zh_female_zhixingnv_uranus_bigtts' },
      { label: '温柔淑女 2.0', value: 'zh_female_wenroushunv_uranus_bigtts' },
    ],
  },
  {
    label: '通用男声',
    options: [
      { label: '云舟 2.0 · 沉稳', value: 'zh_male_m191_uranus_bigtts' },
      { label: '小天 2.0 · 年轻', value: 'zh_male_taocheng_uranus_bigtts' },
      { label: '刘飞 2.0', value: 'zh_male_liufei_uranus_bigtts' },
      { label: '少年梓辛 2.0', value: 'zh_male_shaonianzixin_uranus_bigtts' },
      { label: '解说小明 2.0', value: 'zh_male_jieshuoxiaoming_uranus_bigtts' },
      { label: '阳光青年 2.0', value: 'zh_male_yangguangqingnian_uranus_bigtts' },
      { label: '儒雅青年 2.0', value: 'zh_male_ruyaqingnian_uranus_bigtts' },
      { label: '温暖阿虎 2.0', value: 'zh_male_wennuanahu_uranus_bigtts' },
      { label: '清爽男大 2.0', value: 'zh_male_qingshuangnanda_uranus_bigtts' },
      { label: '磁性解说男声 2.0', value: 'zh_male_cixingjieshuonan_uranus_bigtts' },
    ],
  },
  {
    label: '角色与场景',
    options: [
      { label: '知性灿灿 2.0', value: 'zh_female_cancan_uranus_bigtts' },
      { label: '撒娇学妹 2.0', value: 'zh_female_sajiaoxuemei_uranus_bigtts' },
      { label: '魅力苏菲 2.0', value: 'zh_female_sophie_uranus_bigtts' },
      { label: '高冷御姐 2.0', value: 'zh_female_gaolengyujie_uranus_bigtts' },
      { label: '傲娇霸总 2.0', value: 'zh_male_aojiaobazong_uranus_bigtts' },
      { label: '猴哥 2.0', value: 'zh_male_sunwukong_uranus_bigtts' },
      { label: '熊二 2.0', value: 'zh_male_xionger_uranus_bigtts' },
      { label: '佩奇猪 2.0', value: 'zh_female_peiqi_uranus_bigtts' },
      { label: '四郎 2.0', value: 'zh_male_silang_uranus_bigtts' },
      { label: '武则天 2.0', value: 'zh_female_wuzetian_uranus_bigtts' },
      { label: '奶气萌娃 2.0', value: 'zh_male_naiqimengwa_uranus_bigtts' },
      { label: '天才童声 2.0', value: 'zh_male_tiancaitongsheng_uranus_bigtts' },
      { label: '悬疑解说 2.0', value: 'zh_male_xuanyijieshuo_uranus_bigtts' },
      { label: '深夜播客 2.0', value: 'zh_male_shenyeboke_uranus_bigtts' },
      { label: '儿童绘本 2.0', value: 'zh_female_xiaoxue_uranus_bigtts' },
      { label: 'Tina 老师 2.0', value: 'zh_female_yingyujiaoxue_uranus_bigtts' },
      { label: '暖阳女声 2.0 · 客服', value: 'zh_female_kefunvsheng_uranus_bigtts' },
    ],
  },
  {
    label: '英语音色',
    options: [
      { label: 'Tim · 美式英语男声', value: 'en_male_tim_uranus_bigtts' },
      { label: 'Dacey · 美式英语女声', value: 'en_female_dacey_uranus_bigtts' },
      { label: 'Stokie · 美式英语女声', value: 'en_female_stokie_uranus_bigtts' },
    ],
  },
]

const speedOptions = [
  { label: '0.8x（慢速）', value: 0.8 },
  { label: '1.0x（正常）', value: 1.0 },
  { label: '1.2x（快速）', value: 1.2 },
  { label: '1.5x（更快）', value: 1.5 },
]

const volumeOptions = [
  { label: '0.8（偏低）', value: 0.8 },
  { label: '1.0（标准）', value: 1.0 },
  { label: '1.2（偏高）', value: 1.2 },
]

/**
 * 指令式音色维度：Seed Audio 1.5 支持用自然语言描述声音，无需固定音色 ID。
 * 选项值即自然语言词汇，勾选后拼进提示词的「声音特征要求」。
 */
const descriptorOptions = {
  gender: [
    { label: '男声', value: '男声' },
    { label: '女声', value: '女声' },
  ],
  age: [
    { label: '童声', value: '童声' },
    { label: '青年', value: '青年' },
    { label: '中年', value: '中年' },
    { label: '老年', value: '老年' },
  ],
  style: [
    { label: '温柔', value: '温柔' },
    { label: '磁性', value: '磁性' },
    { label: '沉稳', value: '沉稳' },
    { label: '活泼', value: '活泼' },
    { label: '知性', value: '知性' },
    { label: '播音腔', value: '播音腔' },
    { label: '动漫感', value: '动漫感' },
    { label: '故事感', value: '故事感' },
  ],
  emotion: [
    { label: '舒缓', value: '舒缓' },
    { label: '严肃', value: '严肃' },
    { label: '开心', value: '开心' },
    { label: '悲伤', value: '悲伤' },
    { label: '激昂', value: '激昂' },
    { label: '亲切', value: '亲切' },
  ],
  accent: [
    { label: '普通话', value: '普通话' },
    { label: '粤语', value: '粤语' },
    { label: '四川话', value: '四川话' },
    { label: '东北话', value: '东北话' },
    { label: '台湾腔', value: '台湾腔' },
    { label: '英语', value: '英语' },
    { label: '日语', value: '日语' },
  ],
}

const text = ref('')
const voice = ref(VOICE_AUTO)
const speed = ref(1.0)
const volume = ref(1.0)
const rawPrompt = ref(false)
const gender = ref('')
const age = ref('')
const voiceStyle = ref('')
const emotion = ref('')
const accent = ref('')
const loading = ref(false)
const results = ref([])
let nextId = 1

/** 固定音色 / 高级提示词优先，指令式描述仅在默认朗读模式下生效 */
const fixedVoiceSelected = computed(() => !!voice.value && voice.value !== VOICE_AUTO)
const useDescriptor = computed(() => !fixedVoiceSelected.value && !rawPrompt.value)
const descriptorDisabled = computed(() => loading.value || !useDescriptor.value)

/** 把勾选的维度拼成自然语言，例如「女声、青年、温柔风格、亲切的语气、普通话」 */
const voiceDescriptor = computed(() => {
  const parts = []
  if (gender.value) parts.push(gender.value)
  if (age.value) parts.push(age.value)
  if (voiceStyle.value) parts.push(`${voiceStyle.value}风格`)
  if (emotion.value) parts.push(`${emotion.value}的语气`)
  if (accent.value) parts.push(accent.value)
  return parts.join('、')
})

/** 本页需调用音频生成模型；顶栏选中的是别的模型时给出切换提示 */
const isSpeechModel = computed(() =>
  /seed-audio|contents\/generations/i.test(
    `${currentProvider.value?.model || ''} ${currentProvider.value?.endpoint || ''}`,
  ),
)

/** 调用代理接口生成音频（方舟 Seed Audio 1.5 同步长任务），结果追加到列表 */
async function synthesize() {
  const content = text.value.trim()
  if (!content || loading.value) return

  loading.value = true
  try {
    const { audioUrl, model, outputFormat, durationMs } = await generateSpeech(
      currentProviderId.value,
      content,
      {
        voice: voice.value === VOICE_AUTO || !voice.value ? '' : voice.value,
        voiceDescriptor: useDescriptor.value ? voiceDescriptor.value : '',
        speed: speed.value,
        volume: volume.value,
        rawPrompt: rawPrompt.value,
      },
    )
    results.value.unshift({
      id: nextId++,
      audioUrl,
      text: content,
      model,
      outputFormat,
      durationMs,
    })
    ElMessage.success('音频生成成功')
  } catch (err) {
    ElMessage.error(err?.message || '音频生成失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

function clearResult() {
  results.value = []
}
</script>

<template>
  <div class="tts-page">
    <!-- 当前模型与合成参数 -->
    <el-card shadow="never" class="model-card">
      <template #header>
        <div class="model-head">
          <span class="page-title">文本转语音</span>
          <el-button size="small" text :icon="Delete" :disabled="loading" @click="clearResult">
            清空结果
          </el-button>
        </div>
      </template>

      <el-descriptions :column="1" size="small" border class="model-meta">
        <el-descriptions-item label="名称">{{ currentProvider.name || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="模型">{{ currentProvider.model || '未设置' }}</el-descriptions-item>
        <el-descriptions-item label="接口">{{ currentProvider.endpoint || '未设置' }}</el-descriptions-item>
      </el-descriptions>

      <el-alert
        v-if="!isSpeechModel"
        class="model-warning"
        type="warning"
        show-icon
        :closable="false"
        title="当前顶栏选中的不是语音模型，请在顶部「模型」下拉切换到「火山引擎-文生语音」后再生成"
      />

      <div class="tts-options">
        <div class="option-item">
          <span class="option-label">音色</span>
          <el-select
            v-model="voice"
            class="option-select"
            popper-class="voice-popper"
            placeholder="不指定（模型自动）"
            filterable
            allow-create
            default-first-option
            clearable
            :disabled="loading"
          >
            <el-option-group
              v-for="group in voiceGroups"
              :key="group.label"
              :label="group.label"
            >
              <el-option
                v-for="item in group.options"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-option-group>
          </el-select>
        </div>
        <div class="option-item">
          <span class="option-label">语速</span>
          <el-select v-model="speed" class="option-narrow" :disabled="loading">
            <el-option
              v-for="item in speedOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
        <div class="option-item">
          <span class="option-label">音量</span>
          <el-select v-model="volume" class="option-narrow" :disabled="loading">
            <el-option
              v-for="item in volumeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
        <div class="option-item">
          <el-switch
            v-model="rawPrompt"
            active-text="高级提示词"
            :disabled="loading"
          />
        </div>
      </div>

      <div class="voice-descriptor">
        <div class="descriptor-head">
          <span class="descriptor-title">指令式音色</span>
          <span class="descriptor-tip">
            用自然语言描述声音，无需音色 ID；选择固定音色或开启「高级提示词」时不生效
          </span>
        </div>
        <div class="tts-options descriptor-options">
          <div class="option-item">
            <span class="option-label">性别</span>
            <el-select
              v-model="gender"
              class="option-mid"
              placeholder="不指定"
              clearable
              :disabled="descriptorDisabled"
            >
              <el-option
                v-for="item in descriptorOptions.gender"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </div>
          <div class="option-item">
            <span class="option-label">年龄段</span>
            <el-select
              v-model="age"
              class="option-mid"
              placeholder="不指定"
              clearable
              :disabled="descriptorDisabled"
            >
              <el-option
                v-for="item in descriptorOptions.age"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </div>
          <div class="option-item">
            <span class="option-label">风格气质</span>
            <el-select
              v-model="voiceStyle"
              class="option-mid"
              placeholder="不指定"
              clearable
              :disabled="descriptorDisabled"
            >
              <el-option
                v-for="item in descriptorOptions.style"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </div>
          <div class="option-item">
            <span class="option-label">情绪语气</span>
            <el-select
              v-model="emotion"
              class="option-mid"
              placeholder="不指定"
              clearable
              :disabled="descriptorDisabled"
            >
              <el-option
                v-for="item in descriptorOptions.emotion"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </div>
          <div class="option-item">
            <span class="option-label">语种口音</span>
            <el-select
              v-model="accent"
              class="option-mid"
              placeholder="不指定"
              clearable
              :disabled="descriptorDisabled"
            >
              <el-option
                v-for="item in descriptorOptions.accent"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </div>
        </div>
        <p class="descriptor-preview">
          声音特征要求：{{ voiceDescriptor || '（未设置，由模型自动决定）' }}
        </p>
      </div>

      <p class="option-hint">
        内置官方 2.0 常用音色，也可手动粘贴任意 speaker ID；不指定音色时可用下方「指令式音色」按性别、年龄、风格、情绪、语种自由描述声音，语速与音量由上方数值参数控制。开启「高级提示词」后文本原样发送，可写含时间戳、音乐与音效的完整声音描述。
      </p>
    </el-card>

    <!-- 合成结果 -->
    <section v-loading="loading" class="result">
      <div v-if="!results.length && !loading" class="empty">
        <el-empty
          description="输入文本并点击开始生成，音频生成约需 1–3 分钟"
          :image-size="60"
        />
      </div>

      <div v-for="item in results" :key="item.id" class="result-item">
        <audio class="audio-player" :src="item.audioUrl" controls preload="metadata" />
        <p class="result-text" :title="item.text">{{ item.text }}</p>
        <div class="result-meta">
          <span class="meta-info">
            {{ item.model }} · {{ (item.durationMs / 1000).toFixed(1) }}s ·
            {{ (item.outputFormat || 'mp3').toUpperCase() }}
          </span>
          <a
            class="download-link"
            :href="item.audioUrl"
            :download="`speech-${item.id}.${item.outputFormat || 'mp3'}`"
          >
            <el-icon><Download /></el-icon>
            下载音频
          </a>
        </div>
      </div>
    </section>

    <!-- 文本输入 -->
    <section class="composer">
      <el-input
        v-model="text"
        class="input"
        type="textarea"
        :rows="2"
        resize="none"
        maxlength="10000"
        show-word-limit
        placeholder="输入要朗读的文字；开启「高级提示词」后可写完整声音描述（Enter 生成，Shift + Enter 换行）"
        :disabled="loading"
        @keydown.enter.exact.prevent="synthesize"
      />
      <el-button
        type="primary"
        class="send-btn"
        :icon="MagicStick"
        :loading="loading"
        :disabled="!text.trim()"
        @click="synthesize"
      >
        {{ loading ? '生成中…' : '开始生成' }}
      </el-button>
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

.model-warning {
  margin-top: 14px;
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
  width: 220px;
}

.option-narrow {
  width: 140px;
}

.option-hint {
  margin: 12px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--color-muted);
}

.voice-descriptor {
  margin-top: 16px;
  padding: 12px 14px;
  background: var(--color-surface-soft);
  border-radius: 10px;
}

.descriptor-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.descriptor-title {
  font-size: 13px;
  font-weight: 600;
  color: #2c3e50;
}

.descriptor-tip {
  font-size: 12px;
  color: var(--color-muted);
}

.voice-descriptor .tts-options {
  margin-top: 0;
  gap: 16px;
}

.option-mid {
  width: 130px;
}

.descriptor-preview {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #6b7686;
}

/* 结果容器：单列卡片列表 */
.result {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  min-height: 240px;
  max-height: 46vh;
  overflow-y: auto;
  margin: 20px 0;
  padding: 20px;
  background: var(--color-surface-soft);
  border-radius: 12px;
  align-content: start;
}

.empty {
  display: grid;
  place-items: center;
}

.result-item {
  padding: 14px 16px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.audio-player {
  display: block;
  width: 100%;
  height: 40px;
}

.result-text {
  margin: 10px 0 8px;
  font-size: 13px;
  color: #5c6b7a;
  line-height: 1.6;
  display: -webkit-box;
  line-clamp: 2;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.result-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.meta-info {
  margin-right: auto;
  font-size: 12px;
  color: #9aa3af;
}

.download-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--color-primary, #ff6a00);
  text-decoration: none;
}

.download-link:hover {
  text-decoration: underline;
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

<!-- 下拉弹层 teleport 到 body，scoped 样式无法作用，单独定宽与输入框对齐 -->
<style>
.voice-popper.el-popper {
  min-width: 220px !important;
  max-width: 220px;
}

.voice-popper .el-select-dropdown__item {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
