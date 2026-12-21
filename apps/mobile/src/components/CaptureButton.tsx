import { router } from 'expo-router'
import { Pressable, StyleSheet } from 'react-native'

import { Icon } from '@/components/Icon'
import { useColors } from '@/theme'

/** Each tab's one primary action, styled like the web primary button: capture, or a new note on Notes. 56dp FAB. */
export function CaptureButton({
  label = 'Capture a task',
  onPress = () => router.push('/capture'),
}: {
  label?: string
  onPress?: () => void
}) {
  const colors = useColors()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: colors.outlineStrong }}
      style={[styles.fab, { backgroundColor: colors.primary, shadowColor: '#020617' }]}
    >
      <Icon name="add" color={colors.onPrimary} size={28} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 3,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
  },
})
