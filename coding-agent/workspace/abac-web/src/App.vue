<script setup>
import AppHeader from './components/AppHeader.vue'
</script>

<template>
  <AppHeader />
  <router-view v-slot="{ Component }">
    <component :is="Component" />
  </router-view>
</template>
