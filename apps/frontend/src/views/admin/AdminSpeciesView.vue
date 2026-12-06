<script setup lang="ts">
import { BookOpen } from '@lucide/vue'
import EmptyState from '@/components/common/EmptyState.vue'
import PageHeader from '@/components/common/PageHeader.vue'
</script>

<template>
  <PageHeader title="Species list" subtitle="The canonical genus and species list used across listings." />
  <EmptyState
    :icon="BookOpen"
    title="Species list is empty"
    description="Import or add species so collectors can pick accurate names when listing plants."
  />
</template>
