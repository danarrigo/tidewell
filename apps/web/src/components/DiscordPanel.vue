<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { RefreshCw } from '@lucide/vue'
import * as api from '../api/client'
import type { DiscordStatus } from '../api/types'
import { useWorkspaceStore } from '../stores/workspace'

const store = useWorkspaceStore()
const status = ref<DiscordStatus | null>(null)
const consent = ref(false)
const timezone = ref(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
const loading = ref(true)
const busy = ref(false)
const stale = ref(true)
const error = ref('')
const message = ref('')
let active = false
let generation = 0
let controller: AbortController | undefined
let timeout: ReturnType<typeof setTimeout> | undefined

function discordUrl(value: string | null | undefined) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    if (url.origin === 'https://discord.com' && url.pathname === '/oauth2/authorize')
      return url.href
  } catch {
    /* An untrusted authorization URL must never become a link/navigation. */
  }
  return undefined
}
const installUrl = computed(() => discordUrl(status.value?.install_url))
// Bind acceptance to the notice shipped in this UI, never a server-supplied future version.
const noticeVersion = '2026-11-03'
const noticeCurrent = computed(() => status.value?.consent_version === noticeVersion)
const needsSharingReview = computed(
  () => !!status.value?.connection && status.value.connection.consent_version !== noticeVersion,
)
const sharingNotice =
  'I agree to share task titles, deadlines, selections and completion actions, plus calendar event titles and start/end times requested through commands with Discord. This can include tasks synchronized with Google Tasks or Calendar and events from selected Google calendars. Descriptions, locations and attendees are not shared. Tidewell stores my Discord identity and command timezone; Discord processes command content under its own privacy policy. Disconnecting does not remove messages already sent.'

function cancel() {
  generation++
  controller?.abort()
  clearTimeout(timeout)
}
function begin() {
  cancel()
  const request = new AbortController()
  controller = request
  const current = generation
  const owner = store.user?.id
  timeout = setTimeout(() => request.abort(), 15000)
  return {
    signal: request.signal,
    current: () => active && current === generation && owner === store.user?.id,
  }
}

async function refresh() {
  if (!active || busy.value || !store.user) return
  consent.value = false
  const request = begin()
  loading.value = true
  try {
    const result = await api.getDiscordStatus(request.signal)
    if (!request.current()) return
    consent.value = false
    status.value = result
    if (result.connection) timezone.value = result.connection.timezone
    stale.value = false
    error.value = ''
    if (new URL(window.location.href).searchParams.get('discord') === 'cancelled')
      message.value = 'Discord connection cancelled. No new connection was added.'
  } catch (cause) {
    if (request.current()) {
      stale.value = true
      error.value =
        cause instanceof Error
          ? `${cause.message} Refresh status before making changes.`
          : 'Could not load Discord status. Refresh before making changes.'
    }
  } finally {
    if (request.current()) {
      loading.value = false
      clearTimeout(timeout)
    }
  }
}

async function connect() {
  if (
    !status.value?.configured ||
    !noticeCurrent.value ||
    !consent.value ||
    busy.value ||
    stale.value
  )
    return
  const request = begin()
  busy.value = true
  error.value = ''
  try {
    const result = await api.connectDiscord(
      { timezone: timezone.value, consent_version: noticeVersion, share_calendar_events: true },
      request.signal,
    )
    if (!request.current()) return
    const url = discordUrl(result.authorization_url)
    if (!url) throw new Error('Discord returned an invalid authorization URL.')
    window.location.assign(url)
  } catch (cause) {
    if (request.current()) {
      stale.value = true
      error.value =
        cause instanceof Error
          ? `${cause.message} Refresh status before retrying.`
          : 'Connection not confirmed. Refresh status before retrying.'
    }
  } finally {
    if (request.current()) {
      busy.value = false
      clearTimeout(timeout)
    }
  }
}

async function updateSharing() {
  const connection = status.value?.connection
  if (
    !connection ||
    !status.value?.configured ||
    !noticeCurrent.value ||
    !needsSharingReview.value ||
    !consent.value ||
    busy.value ||
    stale.value
  )
    return
  const request = begin()
  busy.value = true
  error.value = ''
  try {
    const result = await api.updateDiscordConsent(
      { expected_id: connection.id, consent_version: noticeVersion, share_calendar_events: true },
      request.signal,
    )
    if (!request.current()) return
    if (result.id !== connection.id || result.consent_version !== noticeVersion)
      throw new Error('Discord connection changed. Refresh status.')
    status.value = status.value ? { ...status.value, connection: result } : null
    consent.value = false
    message.value = 'Calendar events are enabled for /today. No reconnection was needed.'
  } catch (cause) {
    if (request.current()) {
      stale.value = true
      error.value =
        cause instanceof Error
          ? `${cause.message} Refresh status before retrying.`
          : 'Sharing update not confirmed. Refresh status before retrying.'
    }
  } finally {
    if (request.current()) {
      busy.value = false
      clearTimeout(timeout)
    }
  }
}

async function disconnect() {
  const connection = status.value?.connection
  if (
    !connection ||
    busy.value ||
    stale.value ||
    !window.confirm(
      'Disconnect Discord? Future commands will stop working. Your tasks and messages already sent to Discord will remain.',
    )
  )
    return
  const request = begin()
  busy.value = true
  error.value = ''
  try {
    await api.disconnectDiscord({ expected_id: connection.id }, request.signal)
    if (!request.current()) return
    status.value = status.value ? { ...status.value, connection: null } : null
    consent.value = false
    message.value = 'Discord disconnected. Your tasks are unchanged.'
  } catch (cause) {
    if (request.current()) {
      stale.value = true
      error.value =
        cause instanceof Error
          ? `${cause.message} Refresh status before retrying.`
          : 'Disconnection not confirmed. Refresh status before retrying.'
    }
  } finally {
    if (request.current()) {
      busy.value = false
      clearTimeout(timeout)
    }
  }
}

watch(
  () => store.user?.id,
  () => {
    cancel()
    status.value = null
    consent.value = false
    timezone.value = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    error.value = ''
    message.value = ''
    busy.value = false
    stale.value = true
    void refresh()
  },
  { flush: 'sync' },
)
onMounted(() => {
  active = true
  void refresh()
})
onBeforeUnmount(() => {
  active = false
  cancel()
})
</script>

<template>
  <section class="py-6" aria-labelledby="discord-title" :aria-busy="loading || busy">
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        <h3 id="discord-title" class="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Discord
        </h3>
        <span
          v-if="status"
          class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium"
          :class="
            status.connection
              ? 'border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-400'
              : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
          "
          >{{
            status.connection ? 'Connected' : status.configured ? 'Not connected' : 'Unavailable'
          }}</span
        >
      </div>
      <button
        class="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
        type="button"
        :disabled="loading || busy"
        @click="refresh"
      >
        <RefreshCw :size="14" aria-hidden="true" :class="{ 'animate-spin': loading }" />
        Refresh<span class="sr-only"> Discord status</span>
      </button>
    </div>
    <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
      Add tasks and check your plan from Discord. Replies are visible only to you, not the channel.
      No chat history access, AI, or automatic messages.
    </p>
    <p
      v-if="loading && !status"
      role="status"
      class="mt-4 text-sm text-slate-500 dark:text-slate-400"
    >
      Checking connection…
    </p>
    <template v-else-if="status">
      <p
        v-if="!noticeCurrent && status.configured"
        role="status"
        class="mt-4 text-sm text-amber-800 dark:text-amber-300"
      >
        The Discord sharing notice changed. Save any drafts, then reload Tidewell to review it.
      </p>
      <template v-if="status.connection">
        <p class="mt-4 break-words text-sm">
          Connected as <strong class="font-medium">{{ status.connection.username }}</strong>
          <span class="text-slate-500 dark:text-slate-400">
            · {{ status.connection.timezone }}</span
          >
        </p>
        <dl
          class="mt-3 grid max-w-2xl gap-x-4 gap-y-1 text-sm leading-6 text-slate-500 sm:grid-cols-[auto_minmax(0,1fr)] dark:text-slate-400"
        >
          <dt><code class="text-slate-700 dark:text-slate-300">/add</code></dt>
          <dd>
            Add a task to Inbox, for example
            <code class="break-all">/add title:Finish report due:tomorrow</code>
          </dd>
          <dt><code class="text-slate-700 dark:text-slate-300">/today</code></dt>
          <dd>Show your agenda for today</dd>
          <dt><code class="text-slate-700 dark:text-slate-300">/done</code></dt>
          <dd>Choose a task to complete</dd>
        </dl>
        <form
          v-if="status.configured && noticeCurrent && needsSharingReview"
          class="mt-5 max-w-2xl"
          aria-label="Update Discord sharing"
          @submit.prevent="updateSharing"
        >
          <p class="text-sm leading-6 text-slate-500 dark:text-slate-400">
            Your current notice covers tasks only. Calendar events will not be shared until you
            accept this update. You do not need to disconnect or authorize Discord again.
          </p>
          <label class="mt-4 flex items-start gap-3 text-sm leading-6">
            <input
              v-model="consent"
              class="mt-1 size-4 shrink-0 accent-slate-900 dark:accent-slate-200"
              type="checkbox"
              :disabled="busy || stale"
            />
            <span>{{ sharingNotice }}</span>
          </label>
          <p class="mt-3 text-sm">
            <RouterLink class="underline underline-offset-4" to="/privacy"
              >Privacy Policy</RouterLink
            >
            ·
            <a
              class="underline underline-offset-4"
              href="https://discord.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              >Discord privacy<span class="sr-only"> (opens in a new tab)</span></a
            >
          </p>
          <button
            class="primary-button mt-4"
            type="submit"
            :disabled="busy || stale || loading || !consent"
          >
            {{ busy ? 'Working…' : 'Update Discord sharing' }}
          </button>
        </form>
        <p v-if="!status.configured" class="mt-3 text-sm text-slate-500 dark:text-slate-400">
          Discord is disabled on this installation. You can still disconnect the saved account link.
        </p>
        <div class="mt-5 flex flex-wrap gap-3">
          <a
            v-if="status.configured && installUrl"
            class="secondary-button"
            :href="installUrl"
            target="_blank"
            rel="noopener noreferrer"
            >Install Discord app<span class="sr-only"> (opens in a new tab)</span></a
          >
          <button
            class="secondary-button text-rose-700 dark:text-rose-400"
            type="button"
            :disabled="busy || stale || loading"
            @click="disconnect"
          >
            {{ busy ? 'Working…' : 'Disconnect Discord' }}
          </button>
        </div>
      </template>
      <form
        v-else-if="status.configured"
        class="mt-5 max-w-2xl"
        aria-label="Connect Discord"
        @submit.prevent="connect"
      >
        <label class="block max-w-sm">
          <span class="field-label">Discord command timezone</span>
          <input
            v-model="timezone"
            class="field-input"
            maxlength="128"
            required
            :disabled="busy || stale"
            placeholder="Asia/Jakarta"
            autocomplete="off"
          />
        </label>
        <label class="mt-5 flex items-start gap-3 text-sm leading-6">
          <input
            v-model="consent"
            class="mt-1 size-4 shrink-0 accent-slate-900 dark:accent-slate-200"
            type="checkbox"
            :disabled="busy || stale"
          />
          <span>
            {{ sharingNotice }}
          </span>
        </label>
        <div class="mt-5 flex flex-wrap items-center gap-4">
          <button
            class="primary-button"
            type="submit"
            :disabled="!consent || !timezone.trim() || busy || stale || loading || !noticeCurrent"
          >
            {{ busy ? 'Connecting…' : 'Connect Discord' }}
          </button>
          <RouterLink class="text-sm underline underline-offset-4" to="/privacy"
            >Privacy Policy</RouterLink
          >
          <a
            class="text-sm underline underline-offset-4"
            href="https://discord.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            >Discord privacy<span class="sr-only"> (opens in a new tab)</span></a
          >
        </div>
      </form>
      <p v-else class="mt-4 text-sm text-slate-500 dark:text-slate-400">
        Discord is not enabled on this installation.
      </p>
    </template>
    <p v-if="error" role="alert" class="mt-4 text-sm text-rose-600 dark:text-rose-400">
      {{ error }}
    </p>
    <p v-if="message" role="status" class="mt-4 text-sm text-slate-600 dark:text-slate-300">
      {{ message }}
    </p>
  </section>
</template>
