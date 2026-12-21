import { Stack, useLocalSearchParams } from 'expo-router'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'

import type { Task } from '@/api/client'
import { SectionLabel } from '@/components/ListRow'
import { EmptyState, Failure, Loading } from '@/components/States'
import { TaskRow } from '@/components/TaskRow'
import { useProjects } from '@/projects/data'
import { gutter, space, type, useColors } from '@/theme'
import { useTasks, useToggleTask } from '@/today/data'

function dueMeta(task: Task) {
  if (!task.due_at) return undefined
  return `Due ${new Date(task.due_at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`
}

export default function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const colors = useColors()
  const projects = useProjects()
  const tasks = useTasks()
  const toggle = useToggleTask()
  const project = projects.data?.find((item) => item.id === id)
  const own = (tasks.data ?? []).filter((task) => task.project_id === id && !task.parent_task_id)
  const open = own
    .filter((task) => task.status !== 'completed')
    .sort((a, b) => a.position - b.position)
  const done = own.filter((task) => task.status === 'completed')
  const failure = (!projects.data && projects.error) || (!tasks.data && tasks.error)

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      <Stack.Screen options={{ title: project?.name ?? 'Project' }} />
      {failure ? (
        <Failure
          error={failure}
          onRetry={() => {
            if (projects.error) void projects.refetch()
            if (tasks.error) void tasks.refetch()
          }}
        />
      ) : projects.isPending || tasks.isPending ? (
        <Loading />
      ) : !project ? (
        <EmptyState title="Project not found" body="It may have been deleted or archived." />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: space.xxl }}
          refreshControl={
            <RefreshControl
              refreshing={projects.isRefetching || tasks.isRefetching}
              onRefresh={() => {
                void projects.refetch()
                void tasks.refetch()
              }}
              colors={[colors.primary]}
            />
          }
        >
          {project.outcome ? (
            <Text style={[type.body, styles.outcome, { color: colors.onSurfaceVariant }]}>
              {project.outcome}
            </Text>
          ) : null}
          <SectionLabel detail={String(open.length)}>Open</SectionLabel>
          {open.length ? (
            open.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                meta={dueMeta(task)}
                onToggle={(t) => toggle.mutate(t)}
              />
            ))
          ) : (
            <EmptyState
              title="Nothing open"
              body={
                done.length
                  ? 'Every task in this project is done.'
                  : 'Tasks filed in this project show here.'
              }
            />
          )}
          {done.length ? (
            <>
              <SectionLabel detail={String(done.length)}>Done</SectionLabel>
              {done.map((task) => (
                <TaskRow key={task.id} task={task} onToggle={(t) => toggle.mutate(t)} />
              ))}
            </>
          ) : null}
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  outcome: { paddingHorizontal: gutter, paddingTop: space.sm },
})
