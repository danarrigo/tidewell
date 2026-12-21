<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <footer class="border-t border-slate-200 dark:border-slate-800">
    <div
      class="mx-auto flex max-w-6xl flex-col gap-x-6 gap-y-1 px-5 py-6 text-xs text-slate-600 dark:text-slate-400 sm:flex-row sm:items-center sm:px-8"
    >
      <span class="py-2 sm:mr-auto"
        >Tidewell is independently operated by Daniel in Indonesia.</span
      >
      <RouterLink
        class="-mx-1 inline-flex min-h-10 items-center self-start rounded-md px-1 transition hover:text-slate-950 dark:hover:text-white sm:self-auto"
        to="/delete-account"
      >
        Delete account
      </RouterLink>
      <a
        class="-mx-1 inline-flex min-h-10 items-center self-start rounded-md px-1 transition hover:text-slate-950 dark:hover:text-white sm:self-auto"
        href="mailto:daniel.manurung.dev@gmail.com"
      >
        daniel.manurung.dev@gmail.com
      </a>
    </div>
  </footer>
</template>
