<script setup lang="ts">
import { computed, ref, watch, type PropType, type Ref } from 'vue';
import { marked } from 'marked';

interface Topic {
    topic: string;
    image_prompt?: string;
    article_paragraph?: string;
    post_reading_question?: string;
}

const props = defineProps({
    image: {
        type: String,
        default: '',
    },
    expand: {
        type: Boolean,
        default: false,
    },
    introduction: {
        type: String,
        default: '',
    },
    question: {
        type: String,
        default: '',
    },
    topics: {
        type: Array as PropType<Topic[]>,
        default: () => [],
    },
});
const emit = defineEmits(['expand']);
const pictures: Ref<string[]> = ref([]);
const renderedIntroduction = computed(() => marked.parse(props.introduction) as string);

watch(() => props.question, () => {
    pictures.value = [];
});

const addPic = async (index: number, image_prompt: string) => {
    const picture = pictures.value[index];
    if (picture) return;
    pictures.value[index] = 'https://res.bearbobo.com/resource/upload/e8OEDOJz/loading-5ra4dqqajj4.png';
    try {
        const res = await fetch('/api/gen-image', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                prompt: image_prompt,
            }),
        });
        const data = await res.json() as { url?: string };
        pictures.value[index] = data.url || '';
    } catch (error) {
        console.error('[BookDetails] addPic failed:', error);
        pictures.value[index] = '';
    }
};
</script>
<template>
    <div v-if="expand" class="mask" @click.self="emit('expand')">
        <div class="details">
            <button class="close" type="button" @click="emit('expand')">×</button>
            <img v-if="image" :src="image" alt="book cover" class="cover" />
            <h2>{{ question }}</h2>
            <div class="introduction" v-html="renderedIntroduction"></div>
            <div class="article">
                <div v-for="(topic, index) in topics" :key="index"
                    :class="{ 'topic': true, 'odd': index % 2 === 0, 'even': index % 2 !== 0 }">
                    <div class="topic-title">
                        <h3>{{ topic.topic }}</h3>
                        <div v-if="topic.image_prompt && topic.article_paragraph" class="btn"
                            @click="addPic(index, topic.image_prompt)">配图</div>
                    </div>
                    <img v-if="pictures[index]" :src="pictures[index]" alt="插图" />
                    <p class="article_paragraph" v-html="marked.parse(topic.article_paragraph || '')"></p>
                    <p class="post-reading-question">{{ topic.post_reading_question }}</p>
                </div>
            </div>
        </div>
    </div>
</template>
<style scoped>
.mask {
    position: fixed;
    inset: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px;
    background: rgba(0, 0, 0, 0.45);
}
.details {
    position: relative;
    width: min(720px, 100%);
    max-height: 100%;
    overflow-y: auto;
    padding: 32px;
    border-radius: 24px;
    background: #fff;
}
.close {
    position: absolute;
    top: 12px;
    right: 16px;
    border: 0;
    background: transparent;
    font-size: 28px;
    line-height: 1;
}
.cover {
    display: block;
    width: 200px;
    margin: 0 auto 20px;
    border-radius: 16px;
}
h2 {
    margin: 0 0 16px;
}
.introduction {
    line-height: 1.8;
}
.article_paragraph {
    line-height: 1.9;
}
.post-reading-question {
    margin-top: 12px;
    padding: 10px 14px;
    border-left: 4px solid #409eff;
    background: #f5f9ff;
    color: #4a4a4a;
}
.topic-title {
    display: flex;
    flex-direction: row;
    margin-top: 40px;
}
.topic:first-child .topic-title {
    margin: 0;
}
.topic-title h3 {
    margin: 0;
}
.topic-title .btn {
    margin-right: 20px;
    cursor: pointer;
}
.topic-title .btn:first-of-type {
    margin-left: auto;
}
.topic-title .btn::before {
    content: "< ";
}
.topic-title .btn::after {
    content: " >";
}
/* 奇数段落：图左文右 */
.topic.odd img {
    float: left;
    margin-right: 20px;
}
/* 偶数段落：图右文左 */
.topic.even img {
    float: right;
    margin-left: 20px;
}
/* 图片样式 */
.topic img {
    width: 200px;
    height: auto;
    border-radius: 8px;
    margin-top: 20px;
}
</style>
