<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download, Paperclip, Trash2 } from '@lucide/vue'
import FileUsageStatus from './FileUsageStatus.vue'
import { apiUrl } from '../api/client'
import type { FileRecord } from '../api/types'
import { useWorkspaceStore } from '../stores/workspace'

const props = defineProps<{
  kind: 'project' | 'task' | 'note' | 'event'
  parentId: string
}>()
const store = useWorkspaceStore()
const uploading = ref(false)
const error = ref('')
const idField = computed(() => `${props.kind}_id` as const)
const attachments = computed(() =>
  store.files.filter((file) => file[idField.value] === props.parentId),
)

async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    await store.addFile(file, { [idField.value]: props.parentId })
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
</script>

<template>
  <section class="border-t border-slate-100 pt-4 dark:border-slate-900" aria-label="Attachments">
    <div class="flex items-center justify-between gap-3">
      <p class="field-label">Attachments</p>
      <label
        class="secondary-button cursor-pointer !min-h-9 !px-3 !text-xs has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-35 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-slate-400"
      >
        <Paperclip :size="14" aria-hidden="true" /> {{ uploading ? 'Uploading…' : 'Attach file' }}
        <input
          class="sr-only"
          type="file"
          :disabled="uploading || store.fileUsageLoading || !store.fileUsage"
          @change="upload"
        />
      </label>
    </div>
    <FileUsageStatus compact />
    <p v-if="error" role="alert" class="mt-2 text-xs text-rose-700 dark:text-rose-300">
      {{ error }}
    </p>
    <p v-if="!attachments.length" class="mt-2 text-xs text-slate-500 dark:text-slate-400">
      No files attached.
    </p>
    <div v-else class="mt-2 space-y-1">
      <div
        v-for="file in attachments"
        :key="file.id"
        class="flex items-center rounded-md py-0.5 pl-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-900"
      >
        <Paperclip :size="12" class="mr-2 shrink-0 text-slate-400" aria-hidden="true" />
        <span class="min-w-0 flex-1 truncate" :title="file.filename">{{ file.filename }}</span>
        <a
          class="icon-button"
          :href="apiUrl(`/api/v1/files/${file.id}/download`)"
          :download="file.filename"
          :aria-label="`Download ${file.filename}`"
          ><Download :size="13" aria-hidden="true"
        /></a>
        <button
          class="icon-button hover:!text-rose-700 dark:hover:!text-rose-400"
          type="button"
          :aria-label="`Delete ${file.filename}`"
          @click="remove(file)"
        >
          <Trash2 :size="13" aria-hidden="true" />
        </button>
      </div>
    </div>
  </section>
</template>
