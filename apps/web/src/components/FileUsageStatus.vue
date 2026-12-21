<script setup lang="ts">
import { watch } from 'vue'
import { useWorkspaceStore } from '../stores/workspace'
import { formatBytes } from '../file-usage'

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
const store = useWorkspaceStore()
watch(
  () => store.user?.id,
  (actor) => {
    if (actor) void store.refreshFileUsage()
  },
  { immediate: true },
)
</script>

<template>
  <div
    class="text-xs leading-5 text-slate-500 dark:text-slate-400"
    :class="compact ? 'mt-1' : 'mt-3'"
  >
    <p v-if="!store.user || store.fileUsageLoading" role="status">Checking attachment storage…</p>
    <p v-else-if="store.fileUsageError" class="text-rose-700 dark:text-rose-300" role="alert">
      {{ store.fileUsageError }}
      <button
        type="button"
        class="ml-1 rounded-sm font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        @click="store.refreshFileUsage()"
      >
        Retry limits
      </button>
    </p>
    <p v-else-if="store.fileUsage && compact">
      <span
        >{{ formatBytes(store.fileUsage.used_bytes) }} of
        {{ formatBytes(store.fileUsage.max_user_storage_bytes) }} used</span
      >
      · up to {{ formatBytes(store.fileUsage.max_file_size_bytes) }} per file
    </p>
    <template v-else-if="store.fileUsage">
      <p>
        {{ formatBytes(store.fileUsage.used_bytes) }} of
        {{ formatBytes(store.fileUsage.max_user_storage_bytes) }} used
      </p>
      <p>
        Up to {{ formatBytes(store.fileUsage.max_file_size_bytes) }} per file. Shared service
        capacity is checked on upload.
      </p>
    </template>
  </div>
</template>
