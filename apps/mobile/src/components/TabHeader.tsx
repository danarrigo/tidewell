import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Icon } from '@/components/Icon'
import { gutter, space, type, useColors } from '@/theme'

type IconName = Parameters<typeof Icon>[0]['name']

type ShellAction = { icon: IconName; label: string; onPress: () => void }

/** The page header that tops every tab: plain surface with a hairline, like the web app's header. */
export function TabHeader({
  title,
  subtitle,
  action,
  actions = action ? [action] : [],
  children,
}: {
  title: string
  subtitle?: string
  action?: ShellAction
  /** Icon actions on the right of the title row, in order; the last one aligns with the gutter. */
  actions?: ShellAction[]
  children?: ReactNode
}) {
  const colors = useColors()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[
        styles.shell,
        {
          backgroundColor: colors.shell,
          borderBottomColor: colors.outline,
          paddingTop: insets.top + space.sm,
        },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.titles}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[type.title, { color: colors.onShell }]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={[type.supportStrong, { color: colors.onShellMuted }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actions.length ? (
          <View style={styles.actions}>
            {actions.map((item) => (
              <ShellIconButton key={item.label} {...item} />
            ))}
          </View>
        ) : null}
      </View>
      {children}
    </View>
  )
}

export function ShellIconButton({ icon, label, onPress }: ShellAction) {
  const colors = useColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: colors.surfaceContainerHigh, borderless: true, radius: 24 }}
      style={styles.iconButton}
    >
      <Icon name={icon} color={colors.onShell} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  shell: {
    paddingHorizontal: gutter,
    paddingBottom: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  titles: { flex: 1, paddingRight: space.sm },
  // The last glyph lines up with the gutter; its 48dp target reaches 12dp into it.
  actions: { flexDirection: 'row', marginRight: -12 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
})
