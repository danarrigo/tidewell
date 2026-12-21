<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CreateProjectDialog from '../components/CreateProjectDialog.vue'
import QuickTaskForm from '../components/QuickTaskForm.vue'
import TaskList from '../components/TaskList.vue'
import { eventOccursOnDate, localDateKey, tasksForDate as findTasksForDate } from '../calendar'
import { allDayDateRange } from '../all-day-events'
import { useWorkspaceStore } from '../stores/workspace'
import type { CalendarEvent, Task } from '../api/types'

const store = useWorkspaceStore()
const router = useRouter()
const today = ref(new Date())
let dateRefreshTimer: ReturnType<typeof setInterval> | undefined
const dateHeading = computed(() =>
  new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(today.value),
)

// The workspace loads every collection together; settings stay empty only when that load failed.
const workspaceUnavailable = computed(() => !store.loading && !store.settings)
const reviewMessage = ref('')
const focusTasks = computed(() =>
  (store.dailyPlan?.focus_tasks ?? [])
    .map((focus) => store.tasks.find((task) => task.id === focus.id))
    .filter((task): task is Task => Boolean(task && task.status !== 'completed')),
)
const focusIds = computed(() => new Set(focusTasks.value.map((task) => task.id)))
const dueToday = computed(() =>
  store.tasks.filter(
    (task) =>
      task.status !== 'completed' &&
      !focusIds.value.has(task.id) &&
      task.due_at &&
      new Date(task.due_at).toDateString() === today.value.toDateString(),
  ),
)
const scheduledToday = computed(() =>
  store.tasks.filter(
    (task) =>
      task.status !== 'completed' &&
      !focusIds.value.has(task.id) &&
      task.scheduled_start &&
      new Date(task.scheduled_start).toDateString() === today.value.toDateString() &&
      !dueToday.value.includes(task),
  ),
)
const todayEvents = computed(() => eventsForDate(today.value))
const overdue = computed(() =>
  store.tasks.filter(
    (task) =>
      task.status !== 'completed' &&
      !focusIds.value.has(task.id) &&
      task.due_at &&
      new Date(task.due_at) < startOfDay(today.value),
  ),
)
const upcoming = computed(() =>
  store.tasks
    .filter(
      (task) =>
        !dueToday.value.includes(task) &&
        !scheduledToday.value.includes(task) &&
        !overdue.value.includes(task) &&
        !focusIds.value.has(task.id) &&
        task.status !== 'completed',
    )
    .slice(0, 5),
)
const activeProjects = computed(() =>
  store.projects.filter((project) => project.status === 'active'),
)
const nextSevenDays = computed(() =>
  Array.from({ length: 7 }, (_, index) => {
    const date = startOfDay(today.value)
    date.setDate(date.getDate() + index)
    return date
  }),
)

function startOfDay(value: Date) {
  const date = new Date(value)
  date.setHours(0, 0, 0, 0)
  return date
}

function refreshDate() {
  today.value = new Date()
}

onMounted(() => {
  dateRefreshTimer = setInterval(refreshDate, 30_000)
  document.addEventListener('visibilitychange', refreshDate)
})

onBeforeUnmount(() => {
  if (dateRefreshTimer) clearInterval(dateRefreshTimer)
  document.removeEventListener('visibilitychange', refreshDate)
})

function openProject(projectId: string) {
  store.selectProject(projectId)
  void router.push('/projects')
}

function showAllProjects() {
  store.selectProject(null)
  void router.push('/projects')
}

function calendarTasks(date: Date) {
  return findTasksForDate(store.tasks, date).filter((task) => task.status !== 'completed')
}

function eventsForDate(date: Date) {
  const start = startOfDay(date)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return store.events.filter((event) =>
    allDayDateRange(event)
      ? eventOccursOnDate(event, date)
      : new Date(event.starts_at) < end && new Date(event.ends_at) > start,
  )
}

function openCalendar(date: Date) {
  void router.push({ path: '/calendar', query: { date: localDateKey(date) } })
}

function weekdayLabel(date: Date) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date)
}

function compactDateLabel(date: Date) {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date)
}

function itemCount(date: Date) {
  return calendarTasks(date).length + eventsForDate(date).length
}

function calendarAriaLabel(date: Date) {
  const label = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(date)
  const count = itemCount(date)
  const items = count ? `, ${count} ${count === 1 ? 'item' : 'items'}` : ''
  return `Open ${label} in calendar${items}`
}

function eventTime(event: CalendarEvent) {
  if (event.all_day) return 'All day'
  // Same 24-hour clock as the calendar, so a time reads the same on both screens.
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(event.starts_at))
}

async function reviewDay() {
  reviewMessage.value = ''
  try {
    const review = await store.startDailyReview()
    if (!review) reviewMessage.value = 'Nothing to review right now.'
  } catch {
    reviewMessage.value = 'Could not start the daily review. Try again.'
  }
}

function retryLoad() {
  void store.bootstrap()
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
    <header class="flex flex-col items-start gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div class="min-w-0">
        <p class="text-sm text-slate-500 dark:text-slate-400">{{ dateHeading }}</p>
        <h1 class="page-title">Make today count.</h1>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          class="secondary-button"
          type="button"
          :disabled="workspaceUnavailable"
          @click="reviewDay"
        >
          Review day
        </button>
        <CreateProjectDialog />
      </div>
    </header>
    <p
      class="text-sm text-slate-500 dark:text-slate-400"
      :class="{ 'mt-3': reviewMessage }"
      role="status"
      v-text="reviewMessage"
    />

    <section
      v-if="workspaceUnavailable"
      class="mt-10 border-y border-slate-200 py-12 dark:border-slate-800"
      aria-labelledby="today-unavailable-heading"
    >
      <h2 id="today-unavailable-heading" class="text-sm font-semibold">
        Your plan for today could not be loaded
      </h2>
      <p class="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
        Tasks, events and projects are unavailable right now. Nothing has been changed. Check your
        connection and try again.
      </p>
      <button class="secondary-button mt-5" type="button" @click="retryLoad">Try again</button>
    </section>

    <template v-else>
      <dl
        class="mt-8 grid grid-cols-3 divide-x divide-slate-200 border-y border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-800"
      >
        <div class="py-4 pr-3 sm:pr-8">
          <dt class="min-h-8 text-xs text-slate-500 dark:text-slate-400 sm:min-h-0">Open</dt>
          <dd class="mt-1 text-lg font-medium tabular-nums">{{ store.openTasks.length }}</dd>
        </div>
        <div class="px-3 py-4 sm:px-8">
          <dt class="min-h-8 text-xs text-slate-500 dark:text-slate-400 sm:min-h-0">
            Completed today
          </dt>
          <dd class="mt-1 text-lg font-medium tabular-nums">{{ store.completedToday }}</dd>
        </div>
        <div class="py-4 pl-3 sm:px-8">
          <dt class="min-h-8 text-xs text-slate-500 dark:text-slate-400 sm:min-h-0">
            Active projects
          </dt>
          <dd class="mt-1 text-lg font-medium tabular-nums">{{ activeProjects.length }}</dd>
        </div>
      </dl>

      <div class="mt-6">
        <QuickTaskForm />
      </div>

      <section class="mt-10" aria-labelledby="today-calendar-heading">
        <div class="flex items-baseline justify-between pb-3">
          <h2 id="today-calendar-heading" class="text-sm font-semibold">Calendar</h2>
          <button
            class="rounded-sm text-xs text-slate-500 transition hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:text-slate-400 dark:hover:text-white"
            type="button"
            @click="openCalendar(today)"
          >
            View month
          </button>
        </div>
        <div
          class="grid grid-cols-7 divide-x divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800"
        >
          <button
            v-for="date in nextSevenDays"
            :key="localDateKey(date)"
            class="min-w-0 py-3 text-center transition hover:bg-slate-50 focus-visible:relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400 dark:hover:bg-slate-900 sm:py-4"
            :class="{ 'bg-slate-50 dark:bg-slate-900': localDateKey(date) === localDateKey(today) }"
            type="button"
            :aria-label="calendarAriaLabel(date)"
            :aria-current="localDateKey(date) === localDateKey(today) ? 'date' : undefined"
            @click="openCalendar(date)"
          >
            <span
              class="block truncate text-[11px] uppercase tracking-wide"
              :class="
                localDateKey(date) === localDateKey(today)
                  ? 'font-semibold text-slate-950 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              "
            >
              {{ weekdayLabel(date) }}
            </span>
            <span class="mt-1 block truncate text-xs font-medium tabular-nums sm:text-sm">
              {{ compactDateLabel(date) }}
            </span>
            <span
              class="mt-1 block min-h-4 text-[11px] tabular-nums text-slate-500 dark:text-slate-400"
            >
              {{ itemCount(date) || '' }}
            </span>
          </button>
        </div>
      </section>

      <div
        class="mt-10 grid gap-10 xl:grid-cols-[minmax(0,1fr)_18rem] xl:grid-rows-[auto_auto_1fr] xl:gap-x-14"
      >
        <section
          v-if="todayEvents.length"
          class="min-w-0 xl:col-start-2 xl:row-start-1"
          aria-labelledby="today-events-heading"
        >
          <div
            class="flex items-baseline justify-between border-b border-slate-200 pb-3 dark:border-slate-800"
          >
            <h2 id="today-events-heading" class="text-sm font-semibold">Events</h2>
            <span class="text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {{ todayEvents.length }} today
            </span>
          </div>
          <ul class="divide-y divide-slate-100 dark:divide-slate-900">
            <li v-for="event in todayEvents" :key="event.id" class="flex items-baseline gap-4 py-3">
              <time
                class="w-16 shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400"
                :datetime="event.all_day ? undefined : event.starts_at"
              >
                {{ eventTime(event) }}
              </time>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium" :title="event.title">{{ event.title }}</p>
                <p
                  v-if="event.location"
                  class="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400"
                >
                  {{ event.location }}
                </p>
              </div>
            </li>
          </ul>
        </section>

        <section
          class="min-w-0 xl:col-start-1 xl:row-span-3 xl:row-start-1"
          aria-labelledby="today-tasks-heading"
        >
          <div
            class="flex items-baseline justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800"
          >
            <h2 id="today-tasks-heading" class="text-sm font-semibold">Tasks</h2>
            <span class="text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {{ focusTasks.length }} of 3 in focus · {{ dueToday.length + overdue.length }} due
            </span>
          </div>

          <div v-if="store.openTasks.length" class="space-y-6 py-2">
            <div>
              <h3 class="list-heading">Focus</h3>
              <TaskList
                v-if="focusTasks.length"
                :tasks="focusTasks"
                :projects="store.projects"
                :reorderable="false"
                preserve-order
                focusable
              />
              <p
                v-else
                class="border-b border-slate-200 pb-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400"
              >
                Star up to three tasks below to keep them at the top of today.
              </p>
            </div>
            <div v-if="overdue.length">
              <h3 class="list-heading text-rose-700 dark:text-rose-400">Overdue</h3>
              <TaskList :tasks="overdue" :projects="store.projects" focusable />
            </div>
            <div v-if="dueToday.length">
              <h3 class="list-heading">Due today</h3>
              <TaskList :tasks="dueToday" :projects="store.projects" focusable />
            </div>
            <div v-if="scheduledToday.length">
              <h3 class="list-heading">Scheduled today</h3>
              <TaskList :tasks="scheduledToday" :projects="store.projects" focusable />
            </div>
            <div v-if="upcoming.length">
              <h3 class="list-heading">Next</h3>
              <TaskList :tasks="upcoming" :projects="store.projects" focusable />
            </div>
          </div>
          <div v-else class="py-14 text-center">
            <p class="text-sm font-medium">
              {{ store.tasks.length ? 'Nothing needs your attention.' : 'No tasks yet' }}
            </p>
            <p class="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
              {{
                store.tasks.length
                  ? 'Every open task is done. Capture the next one above when it comes up.'
                  : 'Add your first task above. Only a title is needed; dates and projects can come later.'
              }}
            </p>
          </div>
        </section>

        <section
          class="min-w-0 xl:col-start-2"
          :class="todayEvents.length ? 'xl:row-start-2' : 'xl:row-start-1'"
          aria-labelledby="today-projects-heading"
        >
          <div
            class="flex items-baseline justify-between border-b border-slate-200 pb-3 dark:border-slate-800"
          >
            <h2 id="today-projects-heading" class="text-sm font-semibold">Projects</h2>
            <button
              class="rounded-sm text-xs text-slate-500 transition hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:text-slate-400 dark:hover:text-white"
              type="button"
              @click="showAllProjects"
            >
              View all
            </button>
          </div>
          <ul v-if="activeProjects.length">
            <li v-for="project in activeProjects.slice(0, 5)" :key="project.id">
              <button
                class="group block w-full border-b border-slate-100 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400 dark:border-slate-900"
                type="button"
                @click="openProject(project.id)"
              >
                <span
                  class="block truncate text-sm font-medium text-slate-700 transition group-hover:text-slate-950 dark:text-slate-300 dark:group-hover:text-white"
                >
                  {{ project.name }}
                </span>
                <span class="mt-1 block text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {{ project.completed_tasks }} of {{ project.total_tasks }} tasks complete
                </span>
              </button>
            </li>
          </ul>
          <p v-else class="py-6 text-sm leading-6 text-slate-500 dark:text-slate-400">
            No active projects. Use a project to group tasks around one outcome.
          </p>
        </section>
      </div>
    </template>
  </div>
</template>
