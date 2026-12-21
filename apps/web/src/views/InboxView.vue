<script setup lang="ts">
import { computed, ref } from 'vue'
import QuickTaskForm from '../components/QuickTaskForm.vue'
import TaskList from '../components/TaskList.vue'
import { useWorkspaceStore } from '../stores/workspace'

const store = useWorkspaceStore()
const capture = ref<InstanceType<typeof QuickTaskForm> | null>(null)
const tasks = computed(() =>
  store.tasks.filter((task) => !task.project_id && task.status !== 'completed'),
)
// The workspace loads every collection together; settings stay empty only when that load failed.
const workspaceUnavailable = computed(() => !store.loading && !store.settings)
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-8 px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
    <header>
      <h1 class="page-title !mt-0">Inbox</h1>
      <p class="page-description">
        Capture tasks here. Assign a project or complete them when ready.
      </p>
    </header>
    <section
      v-if="workspaceUnavailable"
      class="border-y border-slate-200 py-12 dark:border-slate-800"
      aria-labelledby="inbox-unavailable-heading"
    >
      <h2 id="inbox-unavailable-heading" class="text-sm font-semibold">
        Your inbox could not be loaded
      </h2>
      <p class="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
        Your tasks are unavailable right now. Nothing has been changed. Check your connection and
        try again.
      </p>
      <button class="secondary-button mt-5" type="button" @click="store.bootstrap()">
        Try again
      </button>
    </section>
    <template v-else>
      <QuickTaskForm ref="capture" :default-project-id="null" />
      <section aria-label="Inbox tasks">
        <TaskList
          bulkable
          :tasks="tasks"
          :projects="store.projects"
          :reorderable="false"
          focusable
          empty-message="Your inbox is clear."
          @focus-lost="capture?.focusTitle()"
        />
      </section>
    </template>
  </div>
</template>
