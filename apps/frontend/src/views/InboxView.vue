<script setup lang="ts">
import { Send } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CollectorAvatar from '@/components/common/CollectorAvatar.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

const conversations = [
  {
    id: 'c1',
    name: 'Priya Raman',
    kind: 'Interest request',
    listing: 'Philodendron gloriosum',
    preview: 'Hi! Is this still available? I can do local pickup.',
    time: '9:42 AM',
    unread: true,
    active: true,
  },
  {
    id: 'c2',
    name: 'June Okafor',
    kind: 'Chat',
    listing: "Monstera 'Thai Constellation'",
    preview: 'Thanks, it arrived safe and happy.',
    time: 'Yesterday',
    unread: true,
  },
  {
    id: 'c3',
    name: 'Tomás Herrera',
    kind: 'Interest request',
    listing: 'Marcgravia sintenisii',
    preview: 'Would you ship to Arizona in December?',
    time: 'Mon',
    unread: true,
  },
  {
    id: 'c4',
    name: 'Theo Achterberg',
    kind: 'Chat',
    listing: 'Anthurium warocqueanum',
    preview: 'Sending photos of the new leaf now.',
    time: 'Nov 28',
  },
]

const messages = [
  {
    from: 'them',
    text: 'Hi! Is the Philodendron gloriosum still available? I can do local pickup in Portland.',
    time: '9:40 AM',
  },
  {
    from: 'me',
    text: 'It is! It has a new leaf hardening off right now. Saturday morning work for you?',
    time: '9:41 AM',
  },
  {
    from: 'them',
    text: 'Saturday is perfect. Could you share a photo of the rhizome?',
    time: '9:42 AM',
  },
]
</script>

<template>
  <PageHeader title="Inbox" subtitle="Interest requests and conversations with other collectors." />

  <div class="grid overflow-hidden rounded-xl border bg-card lg:h-[640px] lg:grid-cols-[360px_1fr]">
    <!-- Conversation list -->
    <section
      aria-label="Conversations"
      class="flex min-h-0 flex-col border-b lg:border-r lg:border-b-0"
    >
      <div class="border-b p-3">
        <Tabs default-value="all">
          <TabsList class="w-full" aria-label="Filter conversations">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="requests">Requests</TabsTrigger>
            <TabsTrigger value="chats">Chats</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <ul class="min-h-0 flex-1 divide-y overflow-y-auto">
        <li v-for="c in conversations" :key="c.id">
          <button
            type="button"
            :aria-current="c.active ? 'true' : undefined"
            :class="
              cn('flex w-full gap-3 px-4 py-4 text-left hover:bg-muted/60', c.active && 'bg-muted')
            "
          >
            <CollectorAvatar :avatar-id="null" />
            <span class="min-w-0 flex-1">
              <span class="flex items-baseline justify-between gap-2">
                <span class="truncate text-sm font-medium text-ink">{{ c.name }}</span>
                <span class="shrink-0 text-xs text-muted-foreground">{{ c.time }}</span>
              </span>
              <span class="block truncate text-xs text-muted-foreground"
                >{{ c.kind }} · {{ c.listing }}</span
              >
              <span class="mt-1 flex items-center gap-2">
                <span
                  :class="cn('truncate text-sm', c.unread ? 'text-ink' : 'text-muted-foreground')"
                  >{{ c.preview }}</span
                >
                <span
                  v-if="c.unread"
                  class="size-2 shrink-0 rounded-full bg-forest-700"
                  aria-label="Unread"
                />
              </span>
            </span>
          </button>
        </li>
      </ul>
    </section>

    <!-- Thread -->
    <section aria-labelledby="thread-heading" class="flex min-h-[480px] flex-col">
      <header class="flex items-center gap-3 border-b px-5 py-4">
        <CollectorAvatar :avatar-id="null" />
        <div class="min-w-0 flex-1">
          <h2 id="thread-heading" class="font-sans text-sm font-medium tracking-normal text-ink">
            Priya Raman
          </h2>
          <p class="truncate text-xs text-muted-foreground">About: Philodendron gloriosum</p>
        </div>
        <Badge variant="secondary">Interest request</Badge>
      </header>

      <ol class="flex flex-1 flex-col gap-4 overflow-y-auto bg-background/60 p-5">
        <li
          v-for="(m, i) in messages"
          :key="i"
          :class="
            cn(
              'flex max-w-[80%] flex-col gap-1',
              m.from === 'me' ? 'items-end self-end' : 'items-start',
            )
          "
        >
          <p
            :class="
              cn(
                'rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                m.from === 'me'
                  ? 'rounded-br-md bg-forest-700 text-ivory'
                  : 'rounded-bl-md border bg-card text-ink',
              )
            "
          >
            {{ m.text }}
          </p>
          <span class="text-xs text-muted-foreground">{{ m.time }}</span>
        </li>
      </ol>

      <form class="flex gap-2 border-t p-4" @submit.prevent>
        <label for="message" class="sr-only">Message</label>
        <Input id="message" placeholder="Write a message" class="h-10 bg-background" />
        <Button type="button" size="icon-lg" aria-label="Send message">
          <Send aria-hidden="true" />
        </Button>
      </form>
    </section>
  </div>
</template>
