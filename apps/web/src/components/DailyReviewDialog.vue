<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { X } from '@lucide/vue'
import {
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from 'reka-ui'
import type { DailyReview, ReviewDecisionAction } from '../api/types'
import { useWorkspaceStore } from '../stores/workspace'

const store = useWorkspaceStore()
// Dismissal is tied to the review object that was shown, so choosing "Review day" again
// (which fetches the review anew) reopens it after "Review later".
const dismissedReview = ref<DailyReview | null>(null)
const actions = ref<Record<string, ReviewDecisionAction>>({})
const rescheduleDates = ref<Record<string, string>>({})
const submitting = ref(false)
const submitError = ref('')
const visible = computed(() =>
  Boolean(store.dailyReview && store.dailyReview !== dismissedReview.value),
)
const canComplete = computed(() =>
  Boolean(
    store.dailyReview?.unfinished_tasks.every(
      (task) =>
        actions.value[task.id] &&
        (actions.value[task.id] !== 'reschedule' || rescheduleDates.value[task.id]),
    ),
  ),
)
const options = [
  ['carry_forward', 'Carry forward'],
  ['reschedule', 'Reschedule'],
  ['remove', 'Remove'],
] as const

watch(
  () => store.dailyReview,
  (review) => {
    submitError.value = ''
    if (!review) return
    actions.value = Object.fromEntries(
      review.unfinished_tasks.map((task) => [task.id, 'carry_forward' as const]),
    )
    rescheduleDates.value = {}
  },
  { immediate: true },
)

function dismiss() {
  dismissedReview.value = store.dailyReview
}

function updateOpen(open: boolean) {
  if (!open) dismiss()
}

async function completeReview() {
  const review = store.dailyReview
  if (!review || !canComplete.value || submitting.value) return
  submitting.value = true
  submitError.value = ''
  try {
    await store.completeDailyReview(
      review.unfinished_tasks.map((task) => ({
        task_id: task.id,
        action: actions.value[task.id]!,
        due_at:
          actions.value[task.id] === 'reschedule'
            ? new Date(`${rescheduleDates.value[task.id]}T23:59:00`).toISOString()
            : null,
      })),
    )
  } catch {
    submitError.value = 'Could not save the review. Your choices are kept. Try again.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <DialogRoot :open="visible" @update:open="updateOpen">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-slate-950/30 data-[state=open]:animate-fade-in" />
      <DialogContent
        v-if="store.dailyReview"
        class="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl outline-none dark:border-slate-800 dark:bg-slate-950 sm:p-6"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Daily review</p>
            <DialogTitle class="mt-1 text-lg font-semibold tracking-tight">
              What should move forward?
            </DialogTitle>
            <DialogDescription class="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
              {{
                store.dailyReview.unfinished_tasks.length
                  ? "Decide what to do with yesterday's unfinished focus tasks."
                  : "Yesterday's focus tasks are all done. Complete the review to start fresh."
              }}
            </DialogDescription>
          </div>
          <button class="icon-button" type="button" aria-label="Close" @click="dismiss">
            <X :size="18" aria-hidden="true" />
          </button>
        </div>

        <form class="mt-5" @submit.prevent="completeReview">
          <fieldset
            v-for="task in store.dailyReview.unfinished_tasks"
            :key="task.id"
            class="border-t border-slate-200 py-4 dark:border-slate-800"
            :disabled="submitting"
          >
            <legend class="float-left mb-3 w-full text-sm font-medium [overflow-wrap:anywhere]">
              {{ task.title }}
            </legend>
            <div class="clear-left grid gap-2 sm:grid-cols-3">
              <label
                v-for="option in options"
                :key="option[0]"
                class="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm transition hover:border-slate-300 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-slate-400 dark:border-slate-800 dark:hover:border-slate-700 dark:has-[:checked]:border-slate-300 dark:has-[:checked]:bg-slate-900"
              >
                <input
                  v-model="actions[task.id]"
                  class="accent-slate-900 focus-visible:outline-none dark:accent-white"
                  type="radio"
                  :name="task.id"
                  :value="option[0]"
                />
                {{ option[1] }}
              </label>
            </div>
            <label v-if="actions[task.id] === 'reschedule'" class="field-label mt-3">
              New deadline
              <input v-model="rescheduleDates[task.id]" class="field-input" type="date" required />
            </label>
          </fieldset>

          <p v-if="submitError" class="mt-2 text-sm text-rose-700 dark:text-rose-300" role="alert">
            {{ submitError }}
          </p>

          <div
            class="mt-2 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-5 dark:border-slate-800"
          >
            <button class="secondary-button" type="button" @click="dismiss">Review later</button>
            <button class="primary-button" type="submit" :disabled="!canComplete || submitting">
              {{ submitting ? 'Saving…' : 'Complete review' }}
            </button>
          </div>
        </form>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
