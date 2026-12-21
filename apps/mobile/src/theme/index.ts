import { StyleSheet, useColorScheme, type TextStyle } from 'react-native'

// Same palette as the web app: Tailwind slate neutrals, near-black primary
// actions, and rose kept for "now", overdue and errors. The shell is the
// plain page surface with a hairline under it, as on the web header.
const light = {
  shell: '#FFFFFF',
  onShell: '#020617',
  onShellMuted: '#64748B',
  surface: '#FFFFFF',
  surfaceContainer: '#F8FAFC',
  surfaceContainerHigh: '#F1F5F9',
  onSurface: '#020617',
  onSurfaceVariant: '#64748B',
  outline: '#E2E8F0',
  outlineStrong: '#7C8BA1',
  primary: '#0F172A',
  onPrimary: '#FFFFFF',
  primaryContainer: '#F1F5F9',
  onPrimaryContainer: '#020617',
  tideFill: '#E2E8F0',
  tideLine: '#64748B',
  tideOver: '#E11D48',
  buoy: '#E11D48',
  onBuoy: '#FFFFFF',
  warnContainer: '#FFF1F2',
  onWarnContainer: '#BE123C',
  error: '#E11D48',
  scrim: 'rgba(2, 6, 23, 0.4)',
}

const dark: typeof light = {
  shell: '#020617',
  onShell: '#FFFFFF',
  onShellMuted: '#94A3B8',
  surface: '#020617',
  surfaceContainer: '#0F172A',
  surfaceContainerHigh: '#1E293B',
  onSurface: '#F1F5F9',
  onSurfaceVariant: '#94A3B8',
  outline: '#1E293B',
  outlineStrong: '#64748B',
  primary: '#FFFFFF',
  onPrimary: '#020617',
  primaryContainer: '#1E293B',
  onPrimaryContainer: '#FFFFFF',
  tideFill: '#1E293B',
  tideLine: '#94A3B8',
  tideOver: '#FB7185',
  buoy: '#FB7185',
  onBuoy: '#020617',
  warnContainer: '#4C0519',
  onWarnContainer: '#FDA4AF',
  error: '#FDA4AF',
  scrim: 'rgba(0, 0, 0, 0.5)',
}

export type Colors = typeof light

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light
}

// Matches the web scale: a large tight page title, quiet 14-16px body, small
// uppercase list headings. Rank is carried by weight and colour, not size jumps.
export const type = StyleSheet.create({
  title: { fontSize: 28, lineHeight: 34, fontWeight: '600', letterSpacing: -1 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  support: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  supportStrong: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  time: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  label: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
}) satisfies Record<string, TextStyle>

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const
export const gutter = space.xl
