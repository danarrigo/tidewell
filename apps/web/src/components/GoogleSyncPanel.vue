<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { RefreshCw } from '@lucide/vue'
import * as api from '../api/client'
import type {
  ActivityEntry,
  GoogleIntegrationStatus,
  SyncConflict,
  Synchronization,
} from '../api/types'
import { synchronizationActive, synchronizationMessage } from '../sync-status'

const integration = ref<GoogleIntegrationStatus | null>(null)
const conflicts = ref<SyncConflict[]>([])
const activity = ref<ActivityEntry[]>([])
const trackedJob = ref<Synchronization | null>(null)
const loading = ref(true)
const refreshing = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')
let mounted = false
let timer: ReturnType<typeof setTimeout> | undefined
let request: AbortController | null = null
const job = computed(() => trackedJob.value ?? integration.value?.latest_synchronization ?? null)
const disconnecting = computed(
  () => job.value?.kind === 'credential_revoke' && synchronizationActive(job.value),
)
const disabled = computed(() => loading.value || busy.value || disconnecting.value)

function disconnectGoogle() {
  if (
    !window.confirm(
      'Disconnect Google? This revokes both Calendar and Tasks access. Existing Google Tasks copies and Tidewell tasks are kept.',
    )
  )
    return
  void queue(api.revokeGoogleIntegration)
}

function scheduleRefresh() {
  clearTimeout(timer)
  if (mounted && !document.hidden) timer = setTimeout(() => void refresh(), 3000)
}

async function refresh() {
  if (request || busy.value || !mounted || document.hidden) return
  clearTimeout(timer)
  const controller = new AbortController()
  request = controller
  loading.value = true
  try {
    const [status, decisions, recentActivity, tracked] = await Promise.all([
      api.getGoogleIntegration(controller.signal),
      api.listSyncConflicts(controller.signal),
      api.listActivity(controller.signal),
      trackedJob.value ? api.getSynchronization(trackedJob.value.id, controller.signal) : null,
    ])
    if (!mounted || controller.signal.aborted) return
    integration.value = status
    conflicts.value = decisions
    activity.value = recentActivity
    trackedJob.value = tracked
    error.value = ''
  } catch {
    if (mounted && !controller.signal.aborted)
      error.value =
        'Could not refresh Google status. Check your connection and refresh status; no completion is confirmed.'
  } finally {
    request = null
    if (mounted) {
      loading.value = false
      scheduleRefresh()
    }
  }
}

async function refreshNow() {
  refreshing.value = true
  try {
    await refresh()
  } finally {
    refreshing.value = false
  }
}

async function queue(action: () => Promise<Synchronization>) {
  if (disabled.value) return
  clearTimeout(timer)
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    const queued = await action()
    if (mounted) trackedJob.value = queued
  } catch {
    if (mounted)
      error.value =
        'Could not confirm this request. Refresh status before trying again. If failures continue, reconnect Google and check calendar permissions.'
  } finally {
    if (mounted) {
      busy.value = false
      scheduleRefresh()
    }
  }
}

function deletionConflict(conflict: SyncConflict) {
  return conflict.allowed_resolutions.length === 1 && conflict.allowed_resolutions[0] === 'google'
}

async function resolve(conflict: SyncConflict, resolution: 'google' | 'tidewell' | 'latest') {
  if (disabled.value || !conflict.allowed_resolutions.includes(resolution)) return
  clearTimeout(timer)
  busy.value = true
  error.value = ''
  try {
    await api.resolveSyncConflict(conflict.id, resolution)
    if (!mounted) return
    conflicts.value = conflicts.value.filter((candidate) => candidate.id !== conflict.id)
    message.value = deletionConflict(conflict)
      ? 'Keep Google saved. The task stays deleted; reconciliation of the standalone Google event is queued.'
      : 'Decision saved. Applying it is queued; synchronization has not completed yet.'
  } catch (cause) {
    if (mounted)
      error.value =
        cause instanceof api.ApiError
          ? `${cause.message} Refresh status and try again.`
          : 'Could not save the conflict decision. Refresh status and try again.'
  } finally {
    if (mounted) {
      busy.value = false
      scheduleRefresh()
    }
  }
}

function visibilityChanged() {
  if (document.hidden) {
    clearTimeout(timer)
    request?.abort()
  } else void refresh()
}

onMounted(() => {
  mounted = true
  document.addEventListener('visibilitychange', visibilityChanged)
  void refresh()
})
onBeforeUnmount(() => {
  mounted = false
  clearTimeout(timer)
  request?.abort()
  document.removeEventListener('visibilitychange', visibilityChanged)
})
</script>

<template>
  <section
    class="py-6"
    aria-label="Google Calendar synchronization"
    :aria-busy="refreshing || busy"
  >
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Google Calendar</h3>
        <span
          v-if="integration"
          class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium"
          :class="
            integration.connected && !disconnecting
              ? 'border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-400'
              : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
          "
          >{{
            disconnecting ? 'Disconnecting' : integration.connected ? 'Connected' : 'Not connected'
          }}</span
        >
      </div>
      <button
        class="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
        type="button"
        :disabled="refreshing || busy"
        @click="refreshNow"
      >
        <RefreshCw :size="14" aria-hidden="true" :class="{ 'animate-spin': refreshing }" />
        Refresh<span class="sr-only"> status</span>
      </button>
    </div>
    <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
      {{
        !integration
          ? loading
            ? 'Loading Google connection…'
            : 'Google connection status unavailable.'
          : integration.connected
            ? 'Connected with encrypted credentials.'
            : 'Not connected. Connect Google to synchronize calendars and scheduled tasks.'
      }}
    </p>

    <div
      v-if="(integration && !integration.connected && !disconnecting) || integration?.connected"
      class="mt-4 flex flex-wrap gap-2"
    >
      <a
        v-if="integration && !integration.connected && !disconnecting"
        class="primary-button"
        :href="api.apiUrl('/api/v1/auth/google/calendar/start')"
        >Connect Google</a
      >
      <template v-if="integration?.connected">
        <button
          class="primary-button"
          type="button"
          :disabled="disabled || synchronizationActive(job)"
          @click="queue(() => api.synchronize())"
        >
          Sync now
        </button>
        <button
          class="secondary-button"
          type="button"
          :disabled="disabled"
          @click="queue(api.discoverGoogleCalendars)"
        >
          <RefreshCw :size="14" aria-hidden="true" /> Discover calendars
        </button>
      </template>
    </div>

    <p
      v-if="job"
      role="status"
      class="mt-4 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300"
    >
      {{ synchronizationMessage(job) }}
    </p>
    <p
      v-if="integration?.pending_synchronization_count"
      class="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400"
    >
      {{ integration.pending_synchronization_count }}
      {{ integration.pending_synchronization_count === 1 ? 'job is' : 'jobs are' }} waiting,
      running, or retrying. A completed request does not mean every change is synchronized.
    </p>
    <p
      v-if="integration?.failed_synchronization_count"
      class="mt-2 max-w-2xl text-sm leading-6 text-amber-800 dark:text-amber-300"
    >
      {{ integration.failed_synchronization_count }}
      {{ integration.failed_synchronization_count === 1 ? 'job' : 'jobs' }} stopped after repeated
      failures. Try the affected action again, or reconnect Google and check calendar permissions.
    </p>
    <p v-if="message" role="status" class="mt-3 text-sm text-slate-600 dark:text-slate-300">
      {{ message }}
    </p>
    <p v-if="error" role="alert" class="mt-3 text-sm text-rose-700 dark:text-rose-400">
      {{ error }}
    </p>

    <div v-if="conflicts.length" class="mt-6">
      <h4 class="text-sm font-semibold text-amber-800 dark:text-amber-300">
        Needs a decision ({{ conflicts.length }})
      </h4>
      <p
        v-if="conflicts.some((conflict) => !deletionConflict(conflict))"
        class="mt-1 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400"
      >
        Both copies changed. Choose which version to keep; the other version's changes will be
        replaced. A Google deletion removes an event or unschedules a task, not the task itself.
      </p>
      <div
        v-for="conflict in conflicts"
        :key="conflict.id"
        class="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800"
      >
        <div class="min-w-0 flex-1 basis-48 text-sm">
          <p class="break-words font-medium">{{ conflict.title }}</p>
          <p
            v-if="deletionConflict(conflict)"
            class="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400"
          >
            The task stays deleted. Keep Google keeps the current Google event as a standalone
            event, without restoring the task.
          </p>
        </div>
        <button
          v-if="conflict.allowed_resolutions.includes('google')"
          class="secondary-button"
          type="button"
          :disabled="disabled"
          @click="resolve(conflict, 'google')"
        >
          {{ deletionConflict(conflict) ? 'Keep Google' : 'Use Google' }}
        </button>
        <button
          v-if="conflict.allowed_resolutions.includes('tidewell')"
          class="secondary-button"
          type="button"
          :disabled="disabled"
          @click="resolve(conflict, 'tidewell')"
        >
          Use Tidewell
        </button>
        <button
          v-if="conflict.allowed_resolutions.includes('latest')"
          class="secondary-button"
          type="button"
          :disabled="disabled"
          @click="resolve(conflict, 'latest')"
        >
          Use latest
        </button>
      </div>
    </div>

    <div v-if="activity.length" class="mt-6">
      <h4 class="text-sm font-semibold text-slate-900 dark:text-slate-100">Recent activity</h4>
      <ul class="mt-2 space-y-1.5">
        <li
          v-for="entry in activity.slice(0, 5)"
          :key="`${entry.created_at}:${entry.kind}`"
          class="text-sm leading-6 text-slate-500 dark:text-slate-400"
        >
          {{ entry.message }}
          <span class="whitespace-nowrap text-slate-500 dark:text-slate-400"
            >·
            {{
              new Date(entry.created_at).toLocaleString(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })
            }}</span
          >
        </li>
      </ul>
    </div>

    <p class="mt-6 max-w-2xl text-xs leading-5 text-slate-500 dark:text-slate-400">
      Connecting lets Tidewell view your Google calendar list and access roles and read, create,
      update, or delete events on calendars allowed by your Google permissions. Tidewell stores
      synchronized event fields and encrypted OAuth credentials only to provide calendar and
      scheduled-task synchronization. It does not use Google data for advertising, sale, or AI
      training. You can disconnect at any time. See the
      <RouterLink class="underline underline-offset-4" to="/privacy">Privacy Policy</RouterLink>.
    </p>

    <div v-if="integration?.connected" class="mt-4 flex flex-wrap items-center gap-2">
      <a
        v-if="!disconnecting"
        class="secondary-button"
        :href="api.apiUrl('/api/v1/auth/google/calendar/start')"
        >Reconnect Google</a
      >
      <button
        class="secondary-button text-rose-700 dark:text-rose-400"
        type="button"
        :disabled="disabled"
        @click="disconnectGoogle"
      >
        Disconnect Google
      </button>
    </div>
  </section>
</template>
