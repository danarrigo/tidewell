import { useQuery } from '@tanstack/react-query'
import { router, Stack } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native'

import { client, unwrap } from '@/api/client'
import { ListRow } from '@/components/ListRow'
import { EmptyState, Failure, Loading } from '@/components/States'
import { excerpt } from '@/notes/data'
import { gutter, space, type, useColors } from '@/theme'

const ICONS = { task: 'check_box', project: 'folder', note: 'description', event: 'event' } as const

export default function SearchScreen() {
  const colors = useColors()
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 250)
    return () => clearTimeout(id)
  }, [text])

  const results = useQuery({
    queryKey: ['search', query],
    enabled: query.length >= 2,
    queryFn: async () =>
      unwrap(await client.GET('/api/v1/search', { params: { query: { q: query, limit: 50 } } }))
        .items,
  })

  const open = (kind: keyof typeof ICONS, id: string) => {
    if (kind === 'task') router.push({ pathname: '/task/[id]', params: { id } })
    else if (kind === 'project') router.push({ pathname: '/project/[id]', params: { id } })
    else if (kind === 'note') router.push({ pathname: '/note/[id]', params: { id } })
    else router.push({ pathname: '/event/[id]', params: { id } })
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      <Stack.Screen options={{ title: 'Search' }} />
      <TextInput
        underlineColorAndroid="transparent"
        autoFocus
        value={text}
        onChangeText={setText}
        placeholder="Tasks, projects, notes, events"
        placeholderTextColor={colors.onSurfaceVariant}
        cursorColor={colors.buoy}
        selectionColor={colors.primaryContainer}
        returnKeyType="search"
        style={[
          type.body,
          styles.input,
          { color: colors.onSurface, backgroundColor: colors.surface, borderColor: colors.outline },
        ]}
        accessibilityLabel="Search"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <FlatList
        data={query.length >= 2 ? (results.data ?? []) : []}
        keyExtractor={(item) => `${item.kind}:${item.id}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: space.xxl }}
        ListEmptyComponent={
          text.trim().length < 2 ? (
            <Text style={[type.support, styles.hint, { color: colors.onSurfaceVariant }]}>
              Type at least two characters to search titles and text.
            </Text>
          ) : results.error && query === text.trim() ? (
            <Failure error={results.error} onRetry={() => void results.refetch()} />
          ) : results.isPending || query !== text.trim() ? (
            <Loading label="Searching…" />
          ) : (
            <EmptyState title={`Nothing matches “${query}”`} />
          )
        }
        renderItem={({ item }) => (
          <ListRow
            icon={ICONS[item.kind]}
            title={item.title || 'Untitled'}
            meta={(item.kind === 'note' ? excerpt(item.excerpt) : item.excerpt) || undefined}
            onPress={() => open(item.kind, item.id)}
          />
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  input: {
    marginHorizontal: gutter,
    marginBottom: space.sm,
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: space.xl,
  },
  hint: { paddingHorizontal: gutter, paddingTop: space.md },
})
