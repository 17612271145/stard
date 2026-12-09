<script setup lang="ts">
import { computed, ref, type Ref } from 'vue';
import { marked } from 'marked';
import MakeQuestion from './components/MakeQuestion.vue';
const question = ref('天空为什么是蓝色的？');
const rewritedQuestions: Ref<Array<string>> = ref([]);
const update = async () => {
  if (!question) return;
  rewritedQuestions.value = [];
  const endpoint = '/api/make-question';
  const eventSource = new EventSource(`${endpoint}?question=${question.value}`);
  eventSource.addEventListener("message", function (e: any) {
    let { uri, delta } = JSON.parse(e.data);
    const matches = uri.match(/questions\/(\d+)\/question$/);
    if (matches) {
      const index = parseInt(matches[1]);
      rewritedQuestions.value[index] = rewritedQuestions.value[index] || '';
      rewritedQuestions.value[index] += delta;
    }
  });
  eventSource.addEventListener('finished', () => {
    console.log('传输完成');
    eventSource.close();
  });
}
const quickAnswer = ref('');
const renderedQuickAnswer = computed(() => marked.parse(quickAnswer.value) as string);
const questionSelected = (question: string) => {
  // console.log('questionSelected', question);
  quickAnswer.value = '';
  const endpoint = '/api/quick-answer';
  const eventSource = new EventSource(`${endpoint}?question=${question}`);
  eventSource.addEventListener("message", function (e: any) {
    let { delta } = JSON.parse(e.data);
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