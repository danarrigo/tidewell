<script setup lang="ts">
import { RouterLink } from 'vue-router'
import BrandLogo from './BrandLogo.vue'
</script>

<template>
  <header class="border-b border-slate-200 dark:border-slate-800">
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
      <RouterLink
        class="shrink-0 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2"
        to="/"
      >
        <BrandLogo />
      </RouterLink>
      <nav
        aria-label="Public navigation"
        class="-mr-1.5 flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 sm:-mr-2 sm:gap-2 sm:text-sm"
      >
        <RouterLink class="public-nav-link" to="/privacy"> Privacy </RouterLink>
        <RouterLink class="public-nav-link" to="/terms"> Terms </RouterLink>
        <a
          class="public-nav-link"
          href="https://github.com/danarrigo/tidewell"
          rel="noreferrer"
          target="_blank"
        >
          Source
        </a>
      </nav>
    </div>
  </header>
</template>

<style scoped>
@reference '../style.css';
.public-nav-link {
  @apply inline-flex min-h-10 items-center rounded-md px-1.5 transition sm:px-2 hover:text-slate-950 dark:hover:text-white;
}
</style>
