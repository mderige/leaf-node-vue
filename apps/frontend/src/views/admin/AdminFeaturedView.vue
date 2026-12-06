<script setup lang="ts">
import { Star } from '@lucide/vue'
import EmptyState from '@/components/common/EmptyState.vue'
import PageHeader from '@/components/common/PageHeader.vue'
</script>

<template>
  <PageHeader title="Featured content" subtitle="Choose the listings and collectors highlighted on Discover." />
  <EmptyState
    :icon="Star"
    title="Nothing featured yet"
    description="Pick listings or collectors to feature in the Discover page's Featured row."
  />
</template>
