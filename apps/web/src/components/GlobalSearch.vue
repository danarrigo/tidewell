<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Search, X } from '@lucide/vue'
import { useRouter } from 'vue-router'
import * as api from '../api/client'
import type { SearchResult } from '../api/types'

const router = useRouter()
const query = ref('')
const results = ref<SearchResult[]>([])
const open = ref(false)
const loading = ref(false)
const selectedIndex = ref(0)
const container = ref<HTMLElement>()
const input = ref<HTMLInputElement | null>(null)
const mobileToggle = ref<HTMLButtonElement | null>(null)
// Below the sm breakpoint the field opens as a bar under the header.
const mobileOpen = ref(false)
const failed = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let generation = 0

watch(query, (value) => {
  if (timer) clearTimeout(timer)
  const request = ++generation
  failed.value = false
  if (!value.trim()) {
    results.value = []
    loading.value = false
    return
  }
  timer = setTimeout(async () => {
    loading.value = true
    open.value = true
    try {
      const found = await api.search(value)
      if (request !== generation) return
      results.value = found
      selectedIndex.value = 0
    } catch {
      if (request !== generation) return
      results.value = []
      failed.value = true
    } finally {
      if (request === generation) loading.value = false
    }
  }, 180)
})

onMounted(() => document.addEventListener('pointerdown', handleDocumentPointerDown))

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
})

function choose(result: SearchResult) {
  open.value = false
  mobileOpen.value = false
  query.value = ''
  if (result.kind === 'note') void router.push({ path: '/notes', query: { note: result.id } })
  else if (result.kind === 'event') void router.push('/calendar')
  else if (result.kind === 'project') {
    void router.push({ path: '/projects', query: { project: result.id } })
  } else void router.push({ path: '/projects', query: { search: result.title } })
}

function clear() {
  query.value = ''
  results.value = []
  selectedIndex.value = 0
  open.value = false
  mobileOpen.value = false
}

function narrowLayout() {
  return Boolean(mobileToggle.value?.getClientRects().length)
}

async function closeFromKeyboard() {
  const returnToToggle = mobileOpen.value && narrowLayout()
  clear()
  if (returnToToggle) {
    await nextTick()
    mobileToggle.value?.focus()
  }
}

async function openMobile() {
  mobileOpen.value = true
  await focusSearch()
}

function moveSelection(offset: number) {
  if (!results.value.length) return
  open.value = true
  selectedIndex.value = (selectedIndex.value + offset + results.value.length) % results.value.length
}

function chooseSelected() {
  const result = results.value[selectedIndex.value]
  if (open.value && result) choose(result)
}

async function focusSearch() {
  if (narrowLayout()) mobileOpen.value = true
  await nextTick()
  input.value?.focus()
  input.value?.select()
}

function handleDocumentPointerDown(event: PointerEvent) {
  if (event.target instanceof Node && !container.value?.contains(event.target)) clear()
}

defineExpose({ focus: focusSearch })
</script>

<template>
  <div ref="container" class="sm:relative" @keydown.esc="closeFromKeyboard">
    <button
      ref="mobileToggle"
      class="icon-button sm:hidden"
      type="button"
      aria-label="Open search"
      title="Search"
      aria-controls="global-search-panel"
      :aria-expanded="mobileOpen"
      @click="mobileOpen ? clear() : openMobile()"
    >
      <Search :size="17" aria-hidden="true" />
    </button>
    <div
      id="global-search-panel"
      class="fixed inset-x-0 top-14 z-40 border-b border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:static sm:block sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:dark:bg-transparent"
      :class="mobileOpen ? 'block' : 'hidden'"
    >
      <label class="relative block">
        <span class="sr-only">Search workspace</span>
        <Search
          class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
          :size="15"
          aria-hidden="true"
        />
        <input
          ref="input"
          v-model="query"
          class="h-10 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-9 text-sm text-slate-950 outline-none transition focus:border-slate-500 focus:ring-1 focus:ring-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-50 dark:focus:border-slate-400 dark:focus:ring-slate-400 sm:h-9 sm:w-52 sm:focus:w-64"
          type="search"
          placeholder="Search workspace"
          autocomplete="off"
          aria-autocomplete="list"
          aria-controls="global-search-results"
          :aria-expanded="open"
          :aria-activedescendant="
            open && !loading && results[selectedIndex]
              ? `search-result-${selectedIndex}`
              : undefined
          "
          @focus="open = Boolean(query)"
          @keydown.down.prevent="moveSelection(1)"
          @keydown.up.prevent="moveSelection(-1)"
          @keydown.enter.prevent="chooseSelected"
        />
        <button
          v-if="query"
          class="absolute right-1 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white"
          type="button"
          aria-label="Clear search"
          @click="clear"
        >
          <X :size="14" aria-hidden="true" />
        </button>
      </label>
      <p class="sr-only" aria-live="polite">
        {{
          !query.trim()
            ? ''
            : loading
              ? 'Searching…'
              : failed
                ? 'Search is unavailable right now.'
                : open
                  ? `${results.length} ${results.length === 1 ? 'result' : 'results'}`
                  : ''
        }}
      </p>
      <div
        v-if="open"
        id="global-search-results"
        class="absolute inset-x-3 top-full z-50 mt-1 max-h-[min(24rem,70dvh)] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-950 sm:inset-x-auto sm:right-0 sm:top-10 sm:mt-0 sm:w-80"
        role="listbox"
        aria-label="Search results"
      >
        <p v-if="loading" class="px-4 py-5 text-xs text-slate-500 dark:text-slate-400">
          Searching…
        </p>
        <button
          v-for="(result, index) in results"
          v-else
          :id="`search-result-${index}`"
          :key="`${result.kind}:${result.id}`"
          class="block w-full border-b border-slate-100 px-4 py-3 text-left last:border-0 dark:border-slate-800"
          :class="
            selectedIndex === index
              ? 'bg-slate-100 dark:bg-slate-800'
              : 'hover:bg-slate-50 dark:hover:bg-slate-900'
          "
          type="button"
          tabindex="-1"
          role="option"
          :aria-selected="selectedIndex === index"
          @mousemove="selectedIndex = index"
          @click="choose(result)"
        >
          <span class="flex items-center justify-between gap-3">
            <span class="truncate text-sm font-medium">{{ result.title }}</span>
            <span
              class="shrink-0 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >{{ result.kind }}</span
            >
          </span>
          <span
            v-if="result.excerpt"
            class="mt-1 block truncate text-xs text-slate-500 dark:text-slate-400"
            >{{ result.excerpt }}</span
          >
        </button>
        <p v-if="!loading && failed" class="px-4 py-5 text-xs text-rose-700 dark:text-rose-300">
          Search is unavailable right now. Try again in a moment.
        </p>
        <p
          v-else-if="!loading && !results.length"
          class="px-4 py-5 text-xs text-slate-500 dark:text-slate-400"
        >
          No matching tasks, projects, notes, or events.
        </p>
      </div>
    </div>
  </div>
</template>
