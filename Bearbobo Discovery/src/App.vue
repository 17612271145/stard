<script setup lang="ts">
import { computed, ref, type Ref } from 'vue';
import { marked } from 'marked';
import MakeQuestion from './components/MakeQuestion.vue';
const question = ref('天空为什么是蓝色的？');
const rewritedQuestions: Ref<Array<string>> = ref([]);
let queries: string[][] = [];
const update = async () => {
  if (!question) return;
  rewritedQuestions.value = [];
  quickAnswer.value = '';
  queries = [];
  const endpoint = '/api/make-question';
  const eventSource = new EventSource(`${endpoint}?question=${question.value}`);
  eventSource.addEventListener("message", function (e: any) {
    let { uri, delta } = JSON.parse(e.data);
    let matches = uri.match(/questions\/(\d+)\/question$/);
    if (matches) {
      const index = parseInt(matches[1]);
      rewritedQuestions.value[index] = rewritedQuestions.value[index] || '';
      rewritedQuestions.value[index] += delta;
    }
    matches = uri.match(/questions\/(\d+)\/query\/(\d+)$/);
    if (matches) {
      const index = parseInt(matches[1]);
      const queryIndex = parseInt(matches[2]);
      queries[index] = queries[index] || [];
      queries[index][queryIndex] = queries[index][queryIndex] || '';
      queries[index][queryIndex] += delta;
    }
  });
  eventSource.addEventListener('finished', () => {
    console.log('传输完成');
    eventSource.close();
  });
}
const quickAnswer = ref('');
const renderedQuickAnswer = computed(() => marked.parse(quickAnswer.value) as string);
const questionSelected = (question: string, index: number) => {
  quickAnswer.value = '';
  const query = (queries[index] ?? []).join(';') || question;
  const endpoint = '/api/generate';
  const params = new URLSearchParams({ question, query });
  const eventSource = new EventSource(`${endpoint}?${params.toString()}`);
  eventSource.addEventListener("message", function (e: any) {
    const { uri, delta } = JSON.parse(e.data);
    if (uri !== 'quick-answer') return;
    quickAnswer.value += delta;
  });
  eventSource.addEventListener('finished', () => {
    console.log('传输完成');
    eventSource.close();
  });
}
</script>
<template>
  <div class="container">
    <div>
      <label>输入：</label><input class="input" v-model="question" />
      <button @click="update">提交</button>
    </div>
    <div class="output">
      <MakeQuestion :questions="rewritedQuestions" @selection="questionSelected" />
      <div v-if="quickAnswer" class="quick-answer" v-html="renderedQuickAnswer"></div>
    </div>
  </div>
</template>
<style scoped>
.container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: start;
}
.input {
  width: 500px;
  height: 30px;
  padding: 0 10px;
}
.output {
  width: 500px;
  height: 300px;
  overflow-y: auto;
}
</style>