import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

import { describeError } from '@/api/client'
import { gutter, space, type, useColors } from '@/theme'

/** A teal spinner beside support copy, 28dp below whatever sits above it. */
export function Loading({ label = 'Loading…' }: { label?: string }) {
  const colors = useColors()
  return (
    <View style={[styles.box, styles.loading]} accessible accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.primary} />
      <Text style={[type.support, { color: colors.onSurfaceVariant }]}>{label}</Text>
    </View>
  )
}

/** What went wrong in plain words, with a way to try again. */
export function Failure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const colors = useColors()
  return (
    <View style={styles.box}>
      <Text accessibilityLiveRegion="polite" style={[type.body, { color: colors.onSurface }]}>
        {describeError(error)}
      </Text>
      <Pressable
        onPress={onRetry}
        accessibilityRole="button"
        android_ripple={{ color: colors.surfaceContainerHigh }}
        style={styles.retry}
      >
        <Text style={[type.supportStrong, { color: colors.primary }]}>Try again</Text>
      </Pressable>
    </View>
  )
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  const colors = useColors()
  return (
    <View style={styles.box} accessible>
      <Text style={[type.bodyStrong, { color: colors.onSurface }]}>{title}</Text>
      {body ? <Text style={[type.support, { color: colors.onSurfaceVariant }]}>{body}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: gutter, paddingTop: space.xxl, paddingBottom: gutter, gap: space.sm },
  loading: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  // The label starts on the gutter; its 48dp target reaches into it.
  retry: {
    minHeight: 48,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: space.md,
    marginHorizontal: -space.md,
  },
})
