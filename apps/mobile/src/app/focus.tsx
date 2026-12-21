import { useMutation, useQueryClient } from '@tanstack/react-query'
import { router, Stack } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native'

import { client, describeError, unwrap } from '@/api/client'
import { Icon } from '@/components/Icon'
import { EmptyState, Failure, Loading } from '@/components/States'
import { gutter, space, type, useColors } from '@/theme'
import { keys, localDateKey, useDailyPlan, useTasks } from '@/today/data'

const LIMIT = 3

export default function FocusScreen() {
  const colors = useColors()
  const queryClient = useQueryClient()
  const date = localDateKey(new Date())
  const plan = useDailyPlan(date)
  const tasks = useTasks()
  const [picked, setPicked] = useState<string[] | null>(null)
  const selected = picked ?? plan.data?.focus_tasks.map((task) => task.id) ?? null

  const save = useMutation({
    mutationFn: async (ids: string[]) =>
      unwrap(
        await client.PUT('/api/v1/daily-plans/{date}/focus', {
          params: { path: { date } },
          body: { task_ids: ids },
        }),
      ),
    onSuccess: (updated) => {
      queryClient.setQueryData(keys.plan(date), updated)
      router.back()
    },
  })

  const failed = (!plan.data && plan.error) || (!tasks.data && tasks.error)
  if (failed) {
    return (
      <Failure
        error={failed}
        onRetry={() => {
          if (plan.error) void plan.refetch()
          if (tasks.error) void tasks.refetch()
        }}
      />
    )
  }
  if (!selected || tasks.isPending) return <Loading />
  // Order by the saved plan, not the live picks, so a row stays under the finger when tapped.
  const saved = plan.data?.focus_tasks.map((task) => task.id) ?? []
  const open = (tasks.data ?? [])
    .filter((task) => task.status !== 'completed' && !task.parent_task_id)
    .sort((a, b) => {
      const chosen = Number(saved.includes(b.id)) - Number(saved.includes(a.id))
      if (chosen) return chosen
      return (
        (a.due_at ? Date.parse(a.due_at) : Infinity) - (b.due_at ? Date.parse(b.due_at) : Infinity)
      )
    })
  const toggle = (id: string) =>
    setPicked(
      selected!.includes(id)
        ? selected!.filter((value) => value !== id)
        : selected!.length < LIMIT
          ? [...selected!, id]
          : selected,
    )

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      <Stack.Screen
        options={{
          title: `Focus · ${selected.length} of ${LIMIT}`,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save focus"
              accessibilityState={{ busy: save.isPending, disabled: save.isPending }}
              onPress={() => save.mutate(selected)}
              disabled={save.isPending}
              style={styles.headerButton}
            >
              {save.isPending ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={[type.supportStrong, { color: colors.primary }]}>Done</Text>
              )}
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={open}
        keyExtractor={(task) => task.id}
        ListHeaderComponent={
          <Text
            accessibilityLiveRegion="polite"
            style={[
              type.support,
              styles.intro,
              { color: save.error ? colors.error : colors.onSurfaceVariant },
            ]}
          >
            {save.error
              ? describeError(save.error)
              : 'Choose up to three tasks that would make today count. Unfinished focus tasks come back in your daily review.'}
          </Text>
        }
        ListEmptyComponent={<EmptyState title="No open tasks" body="Capture something first." />}
        renderItem={({ item }) => {
          const chosen = selected.includes(item.id)
          const full = !chosen && selected.length >= LIMIT
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: chosen, disabled: full }}
              disabled={full}
              onPress={() => toggle(item.id)}
              android_ripple={{ color: colors.surfaceContainerHigh }}
              style={[styles.row, { borderBottomColor: colors.outline, opacity: full ? 0.5 : 1 }]}
            >
              <View style={styles.lead}>
                <View
                  style={[
                    styles.radio,
                    { borderColor: colors.primary },
                    chosen && { backgroundColor: colors.primary },
                  ]}
                >
                  {chosen ? <Icon name="check" color={colors.onPrimary} size={16} /> : null}
                </View>
              </View>
              <View style={styles.text}>
                <Text numberOfLines={2} style={[type.body, { color: colors.onSurface }]}>
                  {item.title}
                </Text>
                {item.due_at ? (
                  <Text
                    numberOfLines={1}
                    style={[type.support, { color: colors.onSurfaceVariant }]}
                  >
                    Due{' '}
                    {new Date(item.due_at).toLocaleDateString(undefined, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          )
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerButton: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center' },
  intro: { paddingHorizontal: gutter, paddingTop: space.sm, paddingBottom: space.md },
  // Same 48dp leading column as TaskRow, so titles line up with the rest of the app.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 60,
    paddingLeft: gutter - 12,
    paddingRight: gutter,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  lead: { width: 48, alignItems: 'center' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
})
