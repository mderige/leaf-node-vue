<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
</script>

<template>
  <Card class="gap-6 py-8">
    <CardHeader class="px-8 text-center">
      <h1 class="text-3xl font-medium text-ink">Join Leaf Node</h1>
      <CardDescription>Catalogue your plants and trade with other collectors.</CardDescription>
    </CardHeader>
    <CardContent class="px-8">
      <form class="space-y-4" @submit.prevent>
        <div class="space-y-2">
          <Label for="name">Display name</Label>
          <Input id="name" autocomplete="name" class="h-10" />
        </div>
        <div class="space-y-2">
          <Label for="username">Username</Label>
          <Input id="username" autocomplete="username" class="h-10" />
        </div>
        <div class="space-y-2">
          <Label for="email">Email</Label>
          <Input id="email" type="email" autocomplete="email" class="h-10" />
        </div>
        <div class="space-y-2">
          <Label for="password">Password</Label>
          <Input id="password" type="password" autocomplete="new-password" class="h-10" />
        </div>
        <div class="flex items-start gap-3 pt-1">
          <Checkbox id="age" class="mt-0.5" />
          <Label for="age" class="text-sm leading-snug font-normal text-ink">I confirm I am 18 or older.</Label>
        </div>
        <Button type="button" size="lg" class="w-full">Create account</Button>
        <p class="text-center text-xs leading-relaxed text-muted-foreground">
          By creating an account you agree to our
          <RouterLink to="/terms" class="font-medium text-forest-700 underline underline-offset-2">Terms of service</RouterLink>
          and
          <RouterLink to="/privacy" class="font-medium text-forest-700 underline underline-offset-2">Privacy policy</RouterLink>.
        </p>
      </form>
    </CardContent>
    <CardFooter class="justify-center px-8 text-sm text-muted-foreground">
      Already have an account?
      <RouterLink to="/sign-in" class="ml-1 font-medium text-forest-700 hover:underline">Sign in</RouterLink>
    </CardFooter>
  </Card>
</template>
