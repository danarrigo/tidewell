<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Download, Trash2, Upload } from '@lucide/vue'
import * as api from '../api/client'
import DiscordPanel from '../components/DiscordPanel.vue'
import EdunexPanel from '../components/EdunexPanel.vue'
import HandlePanel from '../components/HandlePanel.vue'
import GoogleSyncPanel from '../components/GoogleSyncPanel.vue'
import GoogleTasksPanel from '../components/GoogleTasksPanel.vue'
import type { SyncConflictPolicy, ThemePreference } from '../api/types'
import { useWorkspaceStore } from '../stores/workspace'
import { parseTodoistCsv, todoistProjectName, type ParsedTodoistImport } from '../todoist-import'

const store = useWorkspaceStore()
const route = useRoute()
const theme = ref<ThemePreference>('system')
const automaticReview = ref(true)
const sidebarVisible = ref(true)
const conflictPolicy = ref<SyncConflictPolicy>('ask')
const saving = ref(false)
const saveError = ref('')
const saveMessage = ref('')
const saveButton = ref<HTMLButtonElement | null>(null)
const todoistImport = ref<ParsedTodoistImport | null>(null)
const todoistProject = ref('')
const todoistImportBusy = ref(false)
const todoistImportMessage = ref('')
const todoistImportError = ref('')
const deletingAccount = ref(false)
const accountDeleteError = ref('')

watch(
  () => store.settings,
  (settings) => {
    if (!settings) return
    theme.value = settings.theme
    automaticReview.value = settings.automatic_daily_review
    sidebarVisible.value = settings.sidebar_visible
    conflictPolicy.value = settings.sync_conflict_policy
  },
  { immediate: true },
)

async function save() {
  if (!store.settings || saving.value) return
  saving.value = true
  saveError.value = ''
  saveMessage.value = ''
  try {
    await store.saveSettings({
      ...store.settings,
      theme: theme.value,
      automatic_daily_review: automaticReview.value,
      sync_conflict_policy: conflictPolicy.value,
      sidebar_visible: sidebarVisible.value,
    })
    if (theme.value === 'system') localStorage.removeItem('tidewell.theme')
    else localStorage.setItem('tidewell.theme', theme.value)
    const dark =
      theme.value === 'dark' ||
      (theme.value === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
    saveMessage.value = 'Settings saved.'
  } catch (cause) {
    saveError.value =
      cause instanceof Error ? cause.message : 'Could not save settings. Please retry.'
  } finally {
    saving.value = false
    await nextTick()
    saveButton.value?.focus()
  }
}

watch([theme, automaticReview, sidebarVisible, conflictPolicy], () => {
  saveMessage.value = ''
})

const sections = [
  { id: 'settings-preferences', label: 'Preferences' },
  { id: 'settings-handle', label: '@handle' },
  { id: 'settings-integrations', label: 'Integrations' },
  { id: 'settings-data', label: 'Import and export' },
  { id: 'settings-legal', label: 'Privacy and terms' },
  { id: 'settings-delete', label: 'Delete account' },
]

onMounted(async () => {
  if (!route.hash) return
  await nextTick()
  document.getElementById(decodeURIComponent(route.hash.slice(1)))?.scrollIntoView()
})

async function selectTodoistCsv(event: Event) {
  todoistImport.value = null
  todoistImportMessage.value = ''
  todoistImportError.value = ''
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (file.size > 10 * 1024 * 1024) {
    todoistImportError.value = 'Todoist CSV must not exceed 10 MiB.'
    return
  }
  try {
    todoistProject.value = todoistProjectName(file.name)
    todoistImport.value = parseTodoistCsv(await file.text(), todoistProject.value)
  } catch (cause) {
    todoistImportError.value =
      cause instanceof Error ? cause.message : 'Could not read Todoist CSV.'
  }
}

async function importTodoistProject() {
  if (!todoistImport.value) return
  todoistImportBusy.value = true
  todoistImportMessage.value = ''
  todoistImportError.value = ''
  try {
    const result = await api.importTodoist({
      ...todoistImport.value.request,
      project_name: todoistProject.value.trim() || 'Todoist import',
    })
    await store.refresh()
    store.selectedProjectId = result.project.id
    todoistImportMessage.value = `${result.imported_tasks} tasks imported into ${result.project.name}.`
    todoistImport.value = null
  } catch (cause) {
    todoistImportError.value = cause instanceof Error ? cause.message : 'Todoist import failed.'
  } finally {
    todoistImportBusy.value = false
  }
}

async function deleteAccount() {
  if (deletingAccount.value) return
  const confirmation = window.prompt('Type DELETE to permanently remove your account and data.')
  if (confirmation !== 'DELETE') return
  deletingAccount.value = true
  accountDeleteError.value = ''
  try {
    await store.deleteAccount()
  } catch (cause) {
    accountDeleteError.value =
      cause instanceof Error
        ? cause.message
        : 'Account deletion was not confirmed. Refresh to check its status before trying again.'
  } finally {
    deletingAccount.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
    <header>
      <h1 class="page-title !mt-0">Settings</h1>
      <p class="page-description">Preferences, connected apps, your data, and your account.</p>
    </header>

    <div class="mt-8 lg:grid lg:grid-cols-[10rem_minmax(0,1fr)] lg:gap-12">
      <nav aria-label="Settings sections" class="mb-6 lg:mb-0">
        <ul
          class="flex flex-wrap gap-x-4 gap-y-1 text-sm lg:sticky lg:top-20 lg:flex-col lg:gap-0.5"
        >
          <li v-for="section in sections" :key="section.id">
            <a
              :href="`#${section.id}`"
              class="inline-flex min-h-10 items-center rounded-md text-slate-600 underline-offset-4 hover:text-slate-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:text-slate-400 dark:hover:text-white lg:px-2"
              >{{ section.label }}</a
            >
          </li>
        </ul>
      </nav>

      <div class="min-w-0">
        <form
          id="settings-preferences"
          class="scroll-mt-20 border-t border-slate-200 py-8 dark:border-slate-800"
          aria-label="Workspace settings"
          @submit.prevent="save"
        >
          <h2 class="text-base font-semibold text-slate-950 dark:text-white">Preferences</h2>
          <div class="mt-5 grid gap-5 sm:grid-cols-2">
            <div class="min-w-0">
              <label class="field-label" for="settings-theme">Theme</label>
              <select id="settings-theme" v-model="theme" :disabled="saving" class="field-input">
                <option value="system">Use system setting</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
            <div class="min-w-0">
              <label class="field-label" for="settings-conflict-policy"
                >Synchronization conflicts</label
              >
              <select
                id="settings-conflict-policy"
                v-model="conflictPolicy"
                :disabled="saving"
                class="field-input"
                aria-describedby="conflict-policy-help"
              >
                <option value="ask">Always ask</option>
                <option value="latest">Keep most recently edited</option>
                <option value="google">Prefer Google</option>
                <option value="tidewell">Prefer Tidewell</option>
              </select>
              <p
                id="conflict-policy-help"
                class="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400"
              >
                Used when an event or task changed in both Tidewell and Google.
              </p>
            </div>
          </div>
          <div class="mt-6 space-y-4">
            <label class="flex items-start gap-3 text-sm">
              <input
                v-model="automaticReview"
                :disabled="saving"
                class="mt-0.5 size-4 shrink-0 accent-slate-900 dark:accent-slate-200"
                type="checkbox"
              />
              <span>
                <span class="font-medium text-slate-900 dark:text-slate-100"
                  >Start the daily review automatically</span
                >
                <span class="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Ask what to carry forward when yesterday has unfinished focus tasks.
                </span>
              </span>
            </label>
            <label class="flex items-start gap-3 text-sm">
              <input
                v-model="sidebarVisible"
                :disabled="saving"
                class="mt-0.5 size-4 shrink-0 accent-slate-900 dark:accent-slate-200"
                type="checkbox"
              />
              <span>
                <span class="font-medium text-slate-900 dark:text-slate-100">Show sidebar</span>
                <span class="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">
                  Turn off for a full-width workspace. Come back here with <kbd>G</kbd> then
                  <kbd>S</kbd>, or <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd>.
                </span>
              </span>
            </label>
          </div>
          <div class="mt-6 flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
            <p
              v-if="saveError"
              role="alert"
              class="mr-auto text-sm text-rose-700 dark:text-rose-400"
            >
              {{ saveError }}
            </p>
            <p
              v-else
              aria-live="polite"
              class="mr-auto text-sm text-emerald-700 dark:text-emerald-400"
            >
              {{ saveMessage }}
            </p>
            <button
              ref="saveButton"
              class="primary-button"
              type="submit"
              :disabled="saving || !store.settings"
            >
              {{ saving ? 'Saving…' : 'Save settings' }}
            </button>
          </div>
        </form>

        <HandlePanel id="settings-handle" class="scroll-mt-20" />

        <section
          id="settings-integrations"
          class="scroll-mt-20 border-t border-slate-200 pt-8 dark:border-slate-800"
          aria-labelledby="settings-integrations-heading"
        >
          <h2
            id="settings-integrations-heading"
            class="text-base font-semibold text-slate-950 dark:text-white"
          >
            Integrations
          </h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Each connection is optional and can be removed at any time.
          </p>
          <div class="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
            <DiscordPanel />
            <GoogleSyncPanel />
            <GoogleTasksPanel />
            <EdunexPanel v-if="store.operationsAllowed" />
          </div>
        </section>

        <section
          id="settings-data"
          class="scroll-mt-20 border-t border-slate-200 pt-8 dark:border-slate-800"
          aria-labelledby="settings-data-heading"
        >
          <h2
            id="settings-data-heading"
            class="text-base font-semibold text-slate-950 dark:text-white"
          >
            Import and export
          </h2>
          <div class="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
            <section class="py-6" aria-labelledby="todoist-import-heading">
              <h3
                id="todoist-import-heading"
                class="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Import from Todoist
              </h3>
              <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                Choose a project CSV exported from Todoist. You can review what will be imported
                before anything is saved.
              </p>
              <div class="mt-4 flex flex-wrap items-center gap-3">
                <label
                  class="secondary-button cursor-pointer focus-within:ring-2 focus-within:ring-slate-400"
                >
                  <Upload :size="15" aria-hidden="true" /> Choose Todoist CSV
                  <input
                    class="sr-only"
                    type="file"
                    accept=".csv,text/csv"
                    @change="selectTodoistCsv"
                  />
                </label>
                <span v-if="todoistImport" class="text-sm text-slate-500 dark:text-slate-400">
                  {{ todoistImport.report.importedTasks }}
                  {{ todoistImport.report.importedTasks === 1 ? 'task' : 'tasks' }} ready
                </span>
              </div>

              <div
                v-if="todoistImport"
                class="mt-5 rounded-lg border border-slate-200 p-4 dark:border-slate-800"
              >
                <label class="block">
                  <span class="field-label">New project name</span>
                  <input v-model="todoistProject" class="field-input" maxlength="120" />
                </label>
                <dl class="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt class="text-xs text-slate-500 dark:text-slate-400">Tasks</dt>
                    <dd class="mt-1 font-medium tabular-nums">
                      {{ todoistImport.report.importedTasks }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs text-slate-500 dark:text-slate-400">Comments</dt>
                    <dd class="mt-1 font-medium tabular-nums">
                      {{ todoistImport.report.importedComments }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs text-slate-500 dark:text-slate-400">Sections</dt>
                    <dd class="mt-1 font-medium tabular-nums">
                      {{ todoistImport.report.importedSections }}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs text-slate-500 dark:text-slate-400">Skipped rows</dt>
                    <dd class="mt-1 font-medium tabular-nums">
                      {{ todoistImport.report.skippedRows }}
                    </dd>
                  </div>
                </dl>
                <ul
                  v-if="todoistImport.report.warnings.length"
                  class="mt-4 max-h-32 list-disc overflow-y-auto pl-5 text-xs leading-5 text-amber-700 dark:text-amber-400"
                >
                  <li v-for="warning in todoistImport.report.warnings" :key="warning">
                    {{ warning }}
                  </li>
                </ul>
                <div class="mt-5 flex justify-end">
                  <button
                    class="primary-button"
                    type="button"
                    :disabled="todoistImportBusy || !todoistImport.report.importedTasks"
                    @click="importTodoistProject"
                  >
                    {{ todoistImportBusy ? 'Importing…' : 'Import project' }}
                  </button>
                </div>
              </div>
              <p
                v-if="todoistImportError"
                class="mt-4 text-sm text-rose-700 dark:text-rose-400"
                role="alert"
              >
                {{ todoistImportError }}
              </p>
              <p
                v-if="todoistImportMessage"
                class="mt-4 text-sm text-emerald-700 dark:text-emerald-400"
                aria-live="polite"
              >
                {{ todoistImportMessage }}
              </p>
            </section>

            <section class="py-6" aria-labelledby="export-heading">
              <h3
                id="export-heading"
                class="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Export your data
              </h3>
              <p class="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                Download a copy at any time. Your workspace stays as it is.
              </p>
              <div class="mt-4 grid gap-2 sm:grid-cols-2">
                <a class="secondary-button justify-start" :href="api.apiUrl('/api/v1/exports/json')"
                  ><Download :size="15" aria-hidden="true" /> Complete JSON</a
                >
                <a
                  class="secondary-button justify-start"
                  :href="api.apiUrl('/api/v1/exports/tasks.csv')"
                  ><Download :size="15" aria-hidden="true" /> Tasks CSV</a
                >
                <a
                  class="secondary-button justify-start"
                  :href="api.apiUrl('/api/v1/exports/notes.md')"
                  ><Download :size="15" aria-hidden="true" /> Notes Markdown</a
                >
                <a
                  class="secondary-button justify-start"
                  :href="api.apiUrl('/api/v1/exports/calendars.ics')"
                  ><Download :size="15" aria-hidden="true" /> Calendars ICS</a
                >
              </div>
            </section>
          </div>
        </section>

        <section
          id="settings-legal"
          class="scroll-mt-20 border-t border-slate-200 py-8 dark:border-slate-800"
          aria-labelledby="settings-legal-heading"
        >
          <h2
            id="settings-legal-heading"
            class="text-base font-semibold text-slate-950 dark:text-white"
          >
            Privacy and terms
          </h2>
          <p class="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
            How Tidewell handles your data, and the terms for the hosted service.
          </p>
          <div class="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <RouterLink
              class="inline-flex min-h-10 items-center underline underline-offset-4"
              to="/privacy"
              >Privacy Policy</RouterLink
            >
            <RouterLink
              class="inline-flex min-h-10 items-center underline underline-offset-4"
              to="/terms"
              >Terms of Service</RouterLink
            >
          </div>
        </section>

        <section
          id="settings-delete"
          class="scroll-mt-20 border-t border-slate-200 py-8 dark:border-slate-800"
          aria-labelledby="settings-delete-heading"
        >
          <div class="rounded-lg border border-rose-200 p-5 dark:border-rose-900/70">
            <h2
              id="settings-delete-heading"
              class="text-base font-semibold text-rose-700 dark:text-rose-400"
            >
              Delete account
            </h2>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              Permanently deletes your projects, tasks, notes, calendars, files, integration
              credentials and sessions. This cannot be undone.
            </p>
            <ul
              class="mt-3 max-w-2xl list-disc space-y-1 pl-5 text-sm leading-6 text-slate-500 dark:text-slate-400"
            >
              <li>
                Transfer ownership of your groups or delete them first. Group deletion can be undone
                for 60 seconds.
              </li>
              <li>
                If cleanup of connected accounts fails partway, group changes stay paused until you
                run deletion again.
              </li>
            </ul>
            <p
              v-if="accountDeleteError"
              role="alert"
              class="mt-4 text-sm text-rose-700 dark:text-rose-400"
            >
              {{ accountDeleteError }}
            </p>
            <button
              class="secondary-button mt-5 border-rose-300 text-rose-700 hover:border-rose-400 hover:text-rose-800 dark:border-rose-900 dark:text-rose-400 dark:hover:border-rose-700 dark:hover:text-rose-300"
              type="button"
              :disabled="deletingAccount"
              @click="deleteAccount"
            >
              <Trash2 :size="15" aria-hidden="true" />
              {{ deletingAccount ? 'Deleting account…' : 'Delete my account' }}
            </button>
            <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">
              You will be asked to type DELETE to confirm.
            </p>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
