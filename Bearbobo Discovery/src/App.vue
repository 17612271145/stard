<script setup lang="ts">
import { computed, ref, type Ref } from 'vue';
import { marked } from 'marked';
import { get, set } from 'jsonuri';
import MakeQuestion from './components/MakeQuestion.vue';
import BookCard from './components/BookCard.vue';
import BookDetails from './components/BookDetails.vue';

interface Topic {
  topic: string;
  image_prompt?: string;
  article_paragraph?: string;
  post_reading_question?: string;
}

const question = ref('天空为什么是蓝色的？');
const rewritedQuestions: Ref<Array<string>> = ref([]);
const selectedQuestion = ref('');
const coverUrl = ref('');
const quickAnswer = ref('');
const description = ref('');
const topics = ref<Topic[]>([]);
const expand = ref(false);
const renderedQuickAnswer = computed(() => marked.parse(quickAnswer.value) as string);
let queries: string[][] = [];
let makeQuestionSource: EventSource | null = null;
let generateSource: EventSource | null = null;

const update = async () => {
  if (!question.value) return;
  makeQuestionSource?.close();
  makeQuestionSource = null;
  generateSource?.close();
  generateSource = null;
  rewritedQuestions.value = [];
  selectedQuestion.value = '';
  quickAnswer.value = '';
  description.value = '';
  topics.value = [];
  coverUrl.value = '';
  expand.value = false;
  queries = [];
  const endpoint = '/api/make-question';
  const eventSource = new EventSource(`${endpoint}?question=${encodeURIComponent(question.value)}`);
  makeQuestionSource = eventSource;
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
    if (makeQuestionSource === eventSource) makeQuestionSource = null;
  });
}

const questionSelected = (pickedQuestion: string, index: number) => {
  generateSource?.close();
  selectedQuestion.value = pickedQuestion;
  quickAnswer.value = '';
  description.value = '';
  topics.value = [];
  coverUrl.value = '';
  expand.value = false;
  const query = (queries[index] ?? []).join(';') || pickedQuestion;
  const endpoint = '/api/generate';
  const params = new URLSearchParams({ question: pickedQuestion, query });
  const eventSource = new EventSource(`${endpoint}?${params.toString()}`);
  generateSource = eventSource;
  eventSource.addEventListener("message", function (e: any) {
    const { uri, delta } = JSON.parse(e.data);
    if (uri.endsWith('quick-answer')) {
      quickAnswer.value += delta;
    }
    if (uri.endsWith('introduction')) {
      description.value += delta;
    }
    if (uri.endsWith('cover_image')) {
      coverUrl.value = delta;
    }
    if (uri.startsWith('outline/topics/')) {
      const path = uri.slice('outline/topics/'.length);
      const current = (get(topics.value, path) as string | undefined) ?? '';
      set(topics.value, path, current + (typeof delta === 'string' ? delta : ''));
    }
  });
  eventSource.addEventListener('finished', () => {
    console.log('传输完成');
    eventSource.close();
    if (generateSource === eventSource) generateSource = null;
  });
}

const showDetails = () => {
  expand.value = true;
}
const closeDetails = () => {
  expand.value = false;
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
      <div v-html="renderedQuickAnswer"></div>
      <BookCard :image="coverUrl" :description="description" :question="selectedQuestion" @expand="showDetails" />
    </div>
    <BookDetails :image="coverUrl" :expand="expand" :introduction="description" :question="selectedQuestion"
      :topics="topics" @expand="closeDetails" />
  </div>
</template>
<style scoped>
.container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: start;
  width: 100%;
  height: 100vh;
  font-size: .85rem;
}
.input {
  width: 200px;
}
.output {
  margin-top: 30px;
  min-height: 300px;
  width: 100%;
  text-align: left;
}
button {
  padding: 0 10px;
  margin-left: 6px;
}
</style>
