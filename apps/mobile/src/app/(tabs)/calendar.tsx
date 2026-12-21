import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'

import type { Task } from '@/api/client'
import { CaptureButton } from '@/components/CaptureButton'
import { ListRow, SectionLabel } from '@/components/ListRow'
import { EmptyState, Failure, Loading } from '@/components/States'
import { TabHeader } from '@/components/TabHeader'
import { TaskRow } from '@/components/TaskRow'
import { space, type, useColors } from '@/theme'
import { buildAgenda, useDayEvents, useTasks, useToggleTask } from '@/today/data'
import { computeTide } from '@/today/tide'
import { formatDuration, formatTime, TideChart } from '@/today/TideChart'

function startOfDay(date: Date) {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

export default function CalendarScreen() {
  const colors = useColors()
  const queryClient = useQueryClient()
  const today = startOfDay(new Date())
  const [selected, setSelected] = useState(today)
  const [weekStart, setWeekStart] = useState(() => addDays(today, -((today.getDay() + 6) % 7)))
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const tasks = useTasks()
  const events = useDayEvents(selected)
  const toggle = useToggleTask()
  const now = new Date()
  const agenda = useMemo(
    () => buildAgenda(selected, new Date(0), tasks.data ?? [], events.data ?? []),
    [selected, tasks.data, events.data],
  )
  const tide = computeTide(selected, agenda.bookings, now)
  const allDay = (events.data ?? []).filter((event) => event.all_day)
  const isToday = selected.getTime() === today.getTime()
  const onToggle = (task: Task) => toggle.mutate(task)
  const failure = (!events.data && events.error) || (!tasks.data && tasks.error)

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 96 }}
        refreshControl={
          <RefreshControl
            refreshing={events.isRefetching || tasks.isRefetching}
            onRefresh={() => void queryClient.invalidateQueries()}
            colors={[colors.primary]}
          />
        }
      >
        <TabHeader
          title="Calendar"
          subtitle={selected.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          // Week paging lives in the title row so all seven days get a full 48dp cell.
          actions={[
            ...(isToday
              ? []
              : [
                  {
                    icon: 'today' as const,
                    label: 'Go to today',
                    onPress: () => {
                      setSelected(today)
                      setWeekStart(addDays(today, -((today.getDay() + 6) % 7)))
                    },
                  },
                ]),
            {
              icon: 'chevron_left',
              label: 'Previous week',
              onPress: () => setWeekStart(addDays(weekStart, -7)),
            },
            {
              icon: 'chevron_right',
              label: 'Next week',
              onPress: () => setWeekStart(addDays(weekStart, 7)),
            },
          ]}
        >
          <View style={styles.week}>
            {days.map((day) => {
              const active = day.getTime() === selected.getTime()
              const current = day.getTime() === today.getTime()
              return (
                <Pressable
                  key={day.toISOString()}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${day.toLocaleDateString(undefined, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}${current ? ', today' : ''}`}
                  onPress={() => setSelected(day)}
                  android_ripple={{ color: colors.surfaceContainerHigh }}
                  style={[styles.day, active && { backgroundColor: colors.onShell }]}
                >
                  <Text
                    style={[type.label, { color: active ? colors.shell : colors.onShellMuted }]}
                  >
                    {day.toLocaleDateString(undefined, { weekday: 'narrow' })}
                  </Text>
                  <Text
                    style={[
                      type.bodyStrong,
                      {
                        color: active ? colors.shell : current ? colors.buoy : colors.onShell,
                        fontVariant: ['tabular-nums'],
                      },
                    ]}
                  >
                    {day.getDate()}
                  </Text>
                </Pressable>
              )
            })}
          </View>
          <View style={{ marginTop: space.lg }}>
            <TideChart tide={tide} now={now} />
          </View>
        </TabHeader>

        {failure ? (
          <Failure
            error={failure}
            onRetry={() => {
              if (events.error) void events.refetch()
              if (tasks.error) void tasks.refetch()
            }}
          />
        ) : events.isPending || tasks.isPending ? (
          <Loading />
        ) : (
          <>
            {allDay.length ? (
              <>
                <SectionLabel>All day</SectionLabel>
                {allDay.map((event) => (
                  <ListRow
                    key={event.id}
                    icon="event"
                    title={event.title}
                    meta={event.location || undefined}
                    onPress={() =>
                      router.push({ pathname: '/event/[id]', params: { id: event.id } })
                    }
                  />
                ))}
              </>
            ) : null}
            <SectionLabel>Schedule</SectionLabel>
            {agenda.next.length ? (
              agenda.next.map((item) =>
                item.kind === 'task' ? (
                  <TaskRow
                    key={item.id}
                    task={item.task}
                    onToggle={onToggle}
                    meta={`${formatTime(item.start)} – ${formatTime(item.end)} · scheduled`}
                  />
                ) : (
                  <ListRow
                    key={item.id}
                    icon="schedule"
                    title={item.event.title}
                    meta={[
                      `${formatTime(item.start)} – ${formatTime(item.end)}`,
                      formatDuration((item.end.getTime() - item.start.getTime()) / 60000),
                      item.event.location,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    onPress={() =>
                      router.push({ pathname: '/event/[id]', params: { id: item.event.id } })
                    }
                  />
                ),
              )
            ) : (
              <EmptyState
                title="Nothing booked"
                body="Events and scheduled tasks for this day show here."
              />
            )}
            {agenda.due.length ? (
              <>
                <SectionLabel>Due</SectionLabel>
                {agenda.due.map((task) => (
                  <TaskRow key={task.id} task={task} onToggle={onToggle} />
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
      <CaptureButton />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  week: {
    flexDirection: 'row',
    alignItems: 'center',
    // Reaches 12dp into each gutter: seven cells stay at least 48dp wide on a 360dp phone.
    marginHorizontal: -12,
    marginTop: space.sm,
  },
  day: {
    flex: 1,
    minHeight: 56,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    overflow: 'hidden',
  },
})
