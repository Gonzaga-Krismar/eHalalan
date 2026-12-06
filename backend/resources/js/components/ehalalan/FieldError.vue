<script setup lang="ts">
defineProps<{ message?: string; id?: string }>();
</script>

<template>
    <p v-if="message" :id="id" class="error-text" role="alert">{{ message }}</p>
</template>
