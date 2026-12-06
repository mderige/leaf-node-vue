<script setup lang="ts">
import { Flag } from '@lucide/vue'
import EmptyState from '@/components/common/EmptyState.vue'
import PageHeader from '@/components/common/PageHeader.vue'
</script>

<template>
  <PageHeader title="Reports" subtitle="Content and accounts flagged by the community." />
  <EmptyState
    :icon="Flag"
    title="No open reports"
    description="When collectors flag a listing, message or profile, it will appear here for review."
  />
</template>
