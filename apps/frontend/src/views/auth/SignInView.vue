<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
</script>

<template>
  <Card class="gap-6 py-8">
    <CardHeader class="px-8 text-center">
      <h1 class="text-3xl font-medium text-ink">Welcome back</h1>
      <CardDescription>Sign in to tend your collection.</CardDescription>
    </CardHeader>
    <CardContent class="px-8">
      <form class="space-y-4" @submit.prevent>
        <div class="space-y-2">
          <Label for="email">Email</Label>
          <Input id="email" type="email" autocomplete="email" class="h-10" />
        </div>
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <Label for="password">Password</Label>
            <a href="#" class="text-sm text-forest-700 hover:underline" @click.prevent>Forgot password?</a>
          </div>
          <Input id="password" type="password" autocomplete="current-password" class="h-10" />
        </div>
        <Button type="button" size="lg" class="w-full">Sign in</Button>
      </form>
    </CardContent>
    <CardFooter class="justify-center px-8 text-sm text-muted-foreground">
      New to Leaf Node?
      <RouterLink to="/sign-up" class="ml-1 font-medium text-forest-700 hover:underline">Create an account</RouterLink>
    </CardFooter>
  </Card>
</template>
