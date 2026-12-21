<script setup lang="ts">
import { ref } from 'vue'
import { formatBytes as bytes } from '../file-usage'
import { Download, FileUp, Trash2 } from '@lucide/vue'
import FileUsageStatus from '../components/FileUsageStatus.vue'
import { apiUrl } from '../api/client'
import type { FileRecord } from '../api/types'
import { useWorkspaceStore } from '../stores/workspace'

const store = useWorkspaceStore()
const uploading = ref(false)
const error = ref('')

async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    await store.addFile(file)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Upload failed'
  } finally {
    uploading.value = false
    input.value = ''
  }
}

async function remove(file: FileRecord) {
  if (!window.confirm(`Delete “${file.filename}”?`)) return
  error.value = ''
  try {
    await store.removeFile(file)
  } catch {
    error.value = 'Could not delete this file. Retry deletion.'
  }
}

function fileContext(file: FileRecord) {
  if (file.project_id) return 'Project attachment'
  if (file.task_id) return 'Task attachment'
  if (file.note_id) return 'Note attachment'
  if (file.event_id) return 'Event attachment'
  return 'Workspace file'
}
</script>

<template>
  <div class="mx-auto max-w-5xl px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
    <div class="flex flex-col items-start gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div class="min-w-0">
        <h1 class="page-title !mt-0">Files</h1>
        <p class="page-description">
          Private attachments stored in your configured object storage.
        </p>
      </div>
      <label
        class="primary-button cursor-pointer has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-35 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-slate-400 has-[:focus-visible]:ring-offset-2 dark:has-[:focus-visible]:ring-offset-slate-950"
      >
        <FileUp :size="16" aria-hidden="true" /> {{ uploading ? 'Uploading…' : 'Upload file' }}
        <input
          class="sr-only"
          type="file"
          :disabled="uploading || store.fileUsageLoading || !store.fileUsage"
          @change="upload"
        />
      </label>
    </div>
    <FileUsageStatus />
    <p v-if="error" role="alert" class="mt-5 text-sm text-rose-700 dark:text-rose-300">
      {{ error }}
    </p>

    <div class="mt-10 border-y border-slate-200 dark:border-slate-800">
      <div
        v-for="file in store.files"
        :key="file.id"
        class="flex items-center gap-2 border-b border-slate-100 py-3 pl-1 last:border-0 dark:border-slate-900 sm:gap-4 sm:px-2"
      >
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium" :title="file.filename">{{ file.filename }}</p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {{ bytes(file.byte_size) }} · {{ fileContext(file) }} ·
            {{ new Date(file.created_at).toLocaleDateString() }}
          </p>
        </div>
        <a
          class="icon-button"
          :href="apiUrl(`/api/v1/files/${file.id}/download`)"
          :download="file.filename"
          :aria-label="`Download ${file.filename}`"
        >
          <Download :size="16" aria-hidden="true" />
        </a>
        <button
          class="icon-button hover:!text-rose-700 dark:hover:!text-rose-400"
          type="button"
          :aria-label="`Delete ${file.filename}`"
          @click="remove(file)"
        >
          <Trash2 :size="16" aria-hidden="true" />
        </button>
      </div>
      <div v-if="!store.files.length" class="py-16 text-center">
        <p class="text-sm font-medium">No files uploaded</p>
        <p class="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
          Upload a file here, or attach one to a project, task or note from its editor.
        </p>
      </div>
    </div>
  </div>
</template>
