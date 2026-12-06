<script setup lang="ts">
import { Users } from '@lucide/vue'
import EmptyState from '@/components/common/EmptyState.vue'
import PageHeader from '@/components/common/PageHeader.vue'
</script>

<template>
  <PageHeader title="Accounts" subtitle="Search, review and moderate collector accounts." />
  <EmptyState
    :icon="Users"
    title="No accounts to show"
    description="Search for a collector by name, username or email to review their account."
  />
</template>
