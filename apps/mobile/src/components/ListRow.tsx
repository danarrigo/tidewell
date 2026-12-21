import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { Icon } from '@/components/Icon'
import { gutter, space, type, useColors } from '@/theme'

type IconName = Parameters<typeof Icon>[0]['name']

export function ListRow({
  title,
  meta,
  icon,
  trailing,
  onPress,
  chevron = Boolean(onPress),
  external = false,
}: {
  title: string
  meta?: string
  icon?: IconName
  trailing?: ReactNode
  onPress?: () => void
  chevron?: boolean
  /** Opens outside the app: shows open-in-new instead of a chevron. */
  external?: boolean
}) {
  const colors = useColors()
  const content = (
    <>
      {icon ? (
        <View style={styles.lead}>
          <Icon name={icon} color={colors.primary} />
        </View>
      ) : null}
      <View style={[styles.text, !icon && { paddingLeft: gutter }]}>
        <Text numberOfLines={2} style={[type.body, { color: colors.onSurface }]}>
          {title}
        </Text>
        {meta ? (
          <Text numberOfLines={2} style={[type.support, { color: colors.onSurfaceVariant }]}>
            {meta}
          </Text>
        ) : null}
      </View>
      {trailing}
      {external ? (
        <Icon name="open_in_new" color={colors.onSurfaceVariant} size={20} />
      ) : chevron ? (
        <Icon name="chevron_right" color={colors.onSurfaceVariant} />
      ) : null}
    </>
  )
  const rowStyle = [styles.row, { borderBottomColor: colors.outline }]

  // A row with nothing to open is read as one plain item, not a disabled button.
  if (!onPress) {
    return (
      <View accessible style={rowStyle}>
        {content}
      </View>
    )
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityHint={external ? 'Opens in your browser' : undefined}
      android_ripple={{ color: colors.surfaceContainerHigh }}
      style={rowStyle}
    >
      {content}
    </Pressable>
  )
}

/**
 * Uppercase condensed section label: 20dp above a 32dp row. A detail after a middle dot
 * drops to regular weight ("FOCUS · 1 OF 2 DONE"); an optional text button sits on the right.
 */
export function SectionLabel({
  children,
  detail,
  action,
}: {
  children: string
  detail?: string
  action?: { label: string; onPress: () => void }
}) {
  const colors = useColors()
  return (
    <View style={styles.section}>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[type.label, styles.sectionText, { color: colors.onSurfaceVariant }]}
      >
        {children}
        {detail ? <Text style={styles.detail}>{`  ·  ${detail}`}</Text> : null}
      </Text>
      {action ? (
        <Pressable
          onPress={action.onPress}
          accessibilityRole="button"
          android_ripple={{ color: colors.surfaceContainerHigh }}
          style={styles.textButton}
        >
          <Text style={[type.supportStrong, { color: colors.primary }]}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 60,
    paddingVertical: space.sm,
    paddingRight: gutter - 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  lead: { width: 48, marginLeft: gutter - 12, alignItems: 'center' },
  text: { flex: 1, gap: 2, paddingRight: space.sm },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    marginTop: space.xl,
    paddingHorizontal: gutter,
  },
  sectionText: { flex: 1 },
  detail: { fontWeight: '400' },
  // A 48dp target inside the 32dp row: it overhangs the row and the gutter, not the layout.
  textButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    marginVertical: -space.sm,
    marginRight: -space.md,
  },
})
