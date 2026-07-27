import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FutureListView } from '@/components/todo/FutureListView';
import { FutureCalendarView } from '@/components/todo/FutureCalendarView';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTodos } from '@/hooks/use-todos';
import { isFuture } from '@/lib/todo-date-helpers';
import type { Todo } from '@/types/todo';

type ScheduledTodo = Todo & { scheduledAt: string };

function isScheduledFutureTodo(todo: Todo): todo is ScheduledTodo {
  return !todo.completed && typeof todo.scheduledAt === 'string' && isFuture(todo.scheduledAt);
}

function toSortTimestamp(value: string): number {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? Number.POSITIVE_INFINITY : timestamp;
}

function sortFutureTodos(todos: ScheduledTodo[]): ScheduledTodo[] {
  return [...todos].sort((left, right) => {
    const scheduledAtDelta = toSortTimestamp(left.scheduledAt) - toSortTimestamp(right.scheduledAt);

    if (scheduledAtDelta !== 0) {
      return scheduledAtDelta;
    }

    return Date.parse(left.createdAt) - Date.parse(right.createdAt);
  });
}

function toDateKey(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

type ViewMode = 'list' | 'calendar';

export default function FuturesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { todos, isLoading, lastError } = useTodos();
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  const futureTodos = useMemo(() => sortFutureTodos(todos.filter(isScheduledFutureTodo)), [todos]);
  const taskCountByDate = useMemo(() => {
    const counts: Record<string, number> = {};

    for (const todo of futureTodos) {
      const dateKey = toDateKey(todo.scheduledAt);
      if (!dateKey) {
        continue;
      }

      counts[dateKey] = (counts[dateKey] ?? 0) + 1;
    }

    return counts;
  }, [futureTodos]);
  const calendarMonth = useMemo(() => {
    const firstTodo = futureTodos[0];
    if (!firstTodo) {
      return new Date();
    }

    const parsedDate = new Date(firstTodo.scheduledAt);
    return Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  }, [futureTodos]);
  const listError = lastError?.operation === 'load' ? lastError.message : null;

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedView style={styles.header}>
            <ThemedText type="small" themeColor="textSecondary">
              Futuras
            </ThemedText>
            <ThemedText type="subtitle" style={styles.title}>
              Upcoming Tasks
            </ThemedText>
          </ThemedView>

          <ThemedView style={styles.section}>
            <ThemedView style={styles.viewToggle}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: viewMode === 'list' }}
                accessibilityLabel="Exibir tarefas futuras em lista"
                style={({ pressed }) => [
                  styles.toggleButton,
                  {
                    backgroundColor:
                      viewMode === 'list' ? theme.backgroundSelected : theme.backgroundElement,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                onPress={() => {
                  setViewMode('list');
                }}>
                <ThemedText type="smallBold" themeColor={viewMode === 'list' ? 'text' : 'textSecondary'}>
                  Lista
                </ThemedText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: viewMode === 'calendar' }}
                accessibilityLabel="Exibir tarefas futuras no calendário"
                style={({ pressed }) => [
                  styles.toggleButton,
                  {
                    backgroundColor:
                      viewMode === 'calendar' ? theme.backgroundSelected : theme.backgroundElement,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                onPress={() => {
                  setViewMode('calendar');
                }}>
                <ThemedText
                  type="smallBold"
                  themeColor={viewMode === 'calendar' ? 'text' : 'textSecondary'}>
                  Calendário
                </ThemedText>
              </Pressable>
            </ThemedView>

            {isLoading ? (
              <ThemedView style={styles.loadingContainer}>
                <ActivityIndicator />
                <ThemedText type="small" themeColor="textSecondary">
                  Loading tasks...
                </ThemedText>
              </ThemedView>
            ) : (
              <>
                <ThemedText type="default" style={styles.sectionTitle}>
                  {viewMode === 'list' ? 'Lista' : 'Calendário'}
                </ThemedText>

                {viewMode === 'list' ? (
                  <FutureListView todos={futureTodos} />
                ) : (
                  <FutureCalendarView
                    month={calendarMonth}
                    taskCountByDate={taskCountByDate}
                    onSelectDate={(date) => {
                      router.push(`/futures/${date}` as never);
                    }}
                  />
                )}
              </>
            )}

            {listError ? (
              <ThemedText type="small" style={styles.errorText}>
                Could not load future tasks: {listError}
              </ThemedText>
            ) : null}
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.one,
  },
  title: {
    fontFamily: Fonts.rounded,
    fontWeight: '700',
  },
  section: {
    gap: Spacing.two,
  },
  viewToggle: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  toggleButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitle: {
    fontFamily: Fonts.rounded,
    fontWeight: '700',
  },
  loadingContainer: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
    alignItems: 'center',
  },
  errorText: {
    color: '#DC2626',
  },
});
