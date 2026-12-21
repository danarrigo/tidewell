<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { RefreshCw } from '@lucide/vue'
import * as api from '../api/client'
import type { HandleProfile } from '../api/types'
import { useWorkspaceStore } from '../stores/workspace'

const store = useWorkspaceStore()
const profile = ref<HandleProfile | null>(null)
const input = ref('')
const acknowledged = ref(false)
const loading = ref(false)
const busy = ref(false)
const stale = ref(true)
const error = ref('')
const message = ref('')
const entered = computed(() => input.value.trim().replace(/^@/, ''))
const valid = computed(() => /^[a-zA-Z0-9_]{3,30}$/.test(entered.value))
const canonical = computed(() => entered.value.toLowerCase())
let generation = 0
let alive = true
let controller: AbortController | undefined
let timeout: ReturnType<typeof setTimeout> | undefined

function cancel() {
  generation++
  controller?.abort()
  clearTimeout(timeout)
}
function begin() {
  cancel()
  const version = generation
  const owner = store.user?.id
  const request = new AbortController()
  controller = request
  timeout = setTimeout(() => request.abort(), 15000)
  return {
    signal: request.signal,
    current: () => alive && version === generation && owner === store.user?.id,
  }
}
async function refresh() {
  if (!store.user || busy.value) return
  const request = begin()
  acknowledged.value = false
  loading.value = true
  error.value = ''
  try {
    const result = await api.getHandle(request.signal)
    if (!request.current()) return
    profile.value = result
    stale.value = false
  } catch (cause) {
    if (request.current()) {
      stale.value = true
      error.value =
        cause instanceof Error
          ? `${cause.message} Refresh before claiming.`
          : 'Could not load your handle. Refresh before claiming.'
    }
  } finally {
    if (request.current()) {
      loading.value = false
      clearTimeout(timeout)
    }
  }
}
async function claim() {
  if (
    !store.user ||
    profile.value?.handle ||
    !profile.value ||
    stale.value ||
    loading.value ||
    busy.value ||
    !valid.value ||
    !acknowledged.value
  )
    return
  const requested = canonical.value
  const request = begin()
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    const result = await api.claimHandle(
      { handle: requested, expected_user_id: store.user.id },
      request.signal,
    )
    if (!request.current()) return
    if (result.handle !== requested) throw new Error('The handle claim was not confirmed.')
    profile.value = result
    input.value = ''
    acknowledged.value = false
    message.value = 'Your handle has been claimed.'
  } catch (cause) {
    if (request.current()) {
      stale.value = true
      acknowledged.value = false
      error.value =
        cause instanceof Error
          ? `${cause.message} Refresh to check the result before trying again.`
          : 'Claim not confirmed. Refresh to check the result before trying again.'
    }
  } finally {
    if (request.current()) {
      busy.value = false
      clearTimeout(timeout)
    }
  }
}
watch(input, () => {
  acknowledged.value = false
})
watch(
  () => store.user?.id,
  () => {
    cancel()
    profile.value = null
    input.value = ''
    acknowledged.value = false
    loading.value = false
    busy.value = false
    stale.value = true
    error.value = ''
    message.value = ''
    void refresh()
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  alive = false
  cancel()
})
</script>

<template>
  <section
    class="border-t border-slate-200 py-8 dark:border-slate-800"
    aria-labelledby="handle-heading"
    :aria-busy="loading || busy"
  >
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        <h2 id="handle-heading" class="text-base font-semibold text-slate-950 dark:text-white">
          Your @handle
        </h2>
        <span
          v-if="profile"
          class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium"
          :class="
            profile.handle
              ? 'border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-400'
              : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
          "
          >{{ profile.handle ? 'Claimed' : 'Not claimed' }}</span
        >
      </div>
      <button
        type="button"
        class="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
        :disabled="loading || busy"
        @click="refresh"
      >
        <RefreshCw :size="14" aria-hidden="true" :class="{ 'animate-spin': loading }" />
        Refresh<span class="sr-only"> handle</span>
      </button>
    </div>
    <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
      A unique public name people use to invite you to groups. It does not change your display name
      or email, and there is no public directory of accounts.
    </p>
    <p
      v-if="loading && !profile"
      role="status"
      class="mt-4 text-sm text-slate-500 dark:text-slate-400"
    >
      Loading your handle…
    </p>
    <p v-if="error" role="alert" class="mt-4 text-sm text-rose-700 dark:text-rose-400">
      {{ error }}
    </p>
    <p v-if="message" role="status" class="mt-4 text-sm text-emerald-700 dark:text-emerald-400">
      {{ message }}
    </p>
    <div v-if="profile?.handle" class="mt-4">
      <p class="break-all text-base font-medium text-slate-950 dark:text-white">
        @{{ profile.handle }}
      </p>
      <p class="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
        This handle cannot be changed or transferred to another account.
      </p>
    </div>
    <form
      v-else-if="profile"
      class="mt-5 max-w-2xl"
      aria-label="Claim your handle"
      @submit.prevent="claim"
    >
      <label for="profile-handle" class="field-label">Handle</label>
      <input
        id="profile-handle"
        v-model="input"
        class="field-input max-w-sm"
        name="handle"
        maxlength="64"
        autocomplete="off"
        autocapitalize="none"
        :spellcheck="false"
        aria-describedby="handle-help"
        :disabled="busy || loading || stale"
        placeholder="@yourname"
      />
      <p id="handle-help" class="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
        3–30 letters, numbers or underscores. Capitals are ignored, and some names are reserved.
      </p>
      <p v-if="valid" class="mt-3 break-all text-sm">
        You are choosing <strong>@{{ canonical }}</strong
        >.
      </p>
      <label class="mt-4 flex items-start gap-3 text-sm leading-6">
        <input
          v-model="acknowledged"
          type="checkbox"
          class="mt-1 size-4 shrink-0 accent-slate-900 dark:accent-slate-200"
          :disabled="busy || loading || stale"
        />
        <span
          >I understand this handle is public and permanent. It cannot be changed, and it stays
          reserved after account deletion so no one else can use it.</span
        >
      </label>
      <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          class="primary-button"
          type="submit"
          :disabled="!valid || !acknowledged || busy || loading || stale"
        >
          {{ busy ? 'Claiming…' : 'Claim handle' }}
        </button>
        <RouterLink to="/privacy#handles" class="text-sm underline underline-offset-4"
          >Handle privacy and retention</RouterLink
        >
      </div>
    </form>
  </section>
</template>
