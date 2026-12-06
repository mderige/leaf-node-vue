<script setup lang="ts">
import { AtSign } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import UserAvatar from '@/components/common/UserAvatar.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { currentUser } from '@/data/placeholder'

const privacy = [
  { id: 'public-profile', label: 'Public profile', description: 'Anyone can view your profile and listings.', on: true },
  { id: 'public-collection', label: 'Show collection publicly', description: 'Plants marked public appear on your profile.', on: true },
  { id: 'public-greenhouse', label: 'Show greenhouse publicly', description: 'Visitors see plants on display, never sensor readings.', on: false },
]

const sections = [
  { id: 'profile', label: 'Profile' },
  { id: 'username', label: 'Username' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'units', label: 'Units' },
  { id: 'danger', label: 'Danger zone' },
]
</script>

<template>
  <PageHeader title="Settings" subtitle="Manage your profile, privacy and preferences." />

  <div class="grid gap-10 lg:grid-cols-[200px_1fr]">
    <nav aria-label="Settings sections" class="hidden lg:block">
      <ul class="sticky top-24 space-y-1">
        <li v-for="s in sections" :key="s.id">
          <a :href="`#${s.id}`" class="block rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-ink">
            {{ s.label }}
          </a>
        </li>
      </ul>
    </nav>

    <form class="max-w-3xl space-y-6" @submit.prevent>
      <Card id="profile" class="scroll-mt-24">
        <CardHeader>
          <CardTitle class="font-heading text-xl">Profile</CardTitle>
          <CardDescription>How other collectors see you.</CardDescription>
        </CardHeader>
        <CardContent class="space-y-5">
          <div class="flex items-center gap-4">
            <UserAvatar :name="currentUser.displayName" size="lg" />
            <Button type="button" variant="outline" size="sm" class="bg-card">Change photo</Button>
          </div>
          <div class="grid gap-5 sm:grid-cols-2">
            <div class="space-y-2">
              <Label for="display-name">Display name</Label>
              <Input id="display-name" :default-value="currentUser.displayName" />
            </div>
            <div class="space-y-2">
              <Label for="location">Location</Label>
              <Input id="location" :default-value="currentUser.location" />
            </div>
          </div>
          <div class="space-y-2">
            <Label for="bio">Bio</Label>
            <Textarea id="bio" rows="3" placeholder="Tell collectors what you grow" />
          </div>
        </CardContent>
        <CardFooter class="justify-end"><Button type="button">Save profile</Button></CardFooter>
      </Card>

      <Card id="username" class="scroll-mt-24">
        <CardHeader>
          <CardTitle class="font-heading text-xl">Username</CardTitle>
          <CardDescription>Your profile lives at leafnode.app/collectors/your-username.</CardDescription>
        </CardHeader>
        <CardContent>
          <div class="max-w-sm space-y-2">
            <Label for="username-input">Username</Label>
            <div class="relative">
              <AtSign class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input id="username-input" :default-value="currentUser.username" class="pl-9" />
            </div>
          </div>
        </CardContent>
        <CardFooter class="justify-end"><Button type="button">Update username</Button></CardFooter>
      </Card>

      <Card id="privacy" class="scroll-mt-24">
        <CardHeader>
          <CardTitle class="font-heading text-xl">Privacy</CardTitle>
          <CardDescription>Choose what appears on your public profile.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul class="divide-y">
            <li v-for="item in privacy" :key="item.id" class="flex items-start justify-between gap-6 py-4 first:pt-0 last:pb-0">
              <div>
                <Label :for="item.id" class="text-sm font-medium text-ink">{{ item.label }}</Label>
                <p :id="`${item.id}-desc`" class="mt-1 text-sm text-muted-foreground">{{ item.description }}</p>
              </div>
              <Switch :id="item.id" :default-value="item.on" :aria-describedby="`${item.id}-desc`" />
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card id="units" class="scroll-mt-24">
        <CardHeader>
          <CardTitle class="font-heading text-xl">Temperature units</CardTitle>
          <CardDescription>Used for greenhouse readings and care notes.</CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup default-value="f" aria-label="Temperature units" class="flex gap-6">
            <div class="flex items-center gap-2">
              <RadioGroupItem id="unit-f" value="f" />
              <Label for="unit-f">Fahrenheit (°F)</Label>
            </div>
            <div class="flex items-center gap-2">
              <RadioGroupItem id="unit-c" value="c" />
              <Label for="unit-c">Celsius (°C)</Label>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      <Card id="danger" class="scroll-mt-24 ring-attention/40">
        <CardHeader>
          <CardTitle class="font-heading text-xl text-attention">Danger zone</CardTitle>
          <CardDescription>
            Deleting your account removes your collection, listings and messages. This can’t be undone.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button type="button" class="bg-attention text-white hover:bg-attention/90">Delete account</Button>
        </CardFooter>
      </Card>
    </form>
  </div>
</template>
