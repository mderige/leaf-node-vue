<template>
  <footer class="border-t">
    <div
      class="mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10"
    >
      <p>© 2026 Leaf Node. For collectors, by collectors.</p>
      <nav aria-label="Legal">
        <ul class="flex gap-5">
          <li><RouterLink to="/terms" class="hover:text-ink">Terms of service</RouterLink></li>
          <li><RouterLink to="/privacy" class="hover:text-ink">Privacy policy</RouterLink></li>
        </ul>
      </nav>
    </div>
  </footer>
</template>
