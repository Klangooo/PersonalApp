import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';
import { getAll } from '@/repositories/todo-repository';
import type { Todo } from '@/types/todo';

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

type DateParamResult = {
  dateKey: string | null;
  error: string | null;
};

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function toDateKey(input: string): string {
  const parsedDate = new Date(input);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new Error(`Invalid date value: ${input}`);
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
  const day = String(parsedDate.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function resolveDateParam(dateParam: string | string[] | undefined): DateParamResult {
  const value = Array.isArray(dateParam) ? dateParam[0] : dateParam;

  if (typeof value !== 'string' || value.trim().length === 0) {
    return { dateKey: null, error: 'Missing date parameter.' };
  }

  const trimmedValue = value.trim();
  if (!DATE_KEY_REGEX.test(trimmedValue)) {
    return { dateKey: null, error: `Invalid date parameter: "${trimmedValue}".` };
  }

  try {
    const normalized = toDateKey(`${trimmedValue}T12:00:00`);
    if (normalized !== trimmedValue) {
      return { dateKey: null, error: `Invalid calendar date: "${trimmedValue}".` };
    }

    return { dateKey: trimmedValue, error: null };
  } catch (error) {
    return {
      dateKey: null,
      error: `Invalid date parameter: ${getErrorMessage(error)}`,
    };
  }
}

function getTodoDateKey(todo: Todo): string {
  return toDateKey(todo.scheduledAt ?? todo.createdAt);
}

function sortDayTodos(todos: Todo[]): Todo[] {
  return [...todos].sort((left, right) => {
    if (left.completed !== right.completed) {
      return left.completed ? 1 : -1;
    }

    return new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
  });
}

export default function FutureDayDetailScreen() {
  const { date } = useLocalSearchParams<{ date?: string | string[] }>();
  const [dayTodos, setDayTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const dateResult = useMemo(() => resolveDateParam(date), [date]);
  const selectedDateTitle = useMemo(() => {
    if (!dateResult.dateKey) {
      return 'Future Tasks';
    }

    const dayDate = new Date(`${dateResult.dateKey}T12:00:00`);
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(dayDate);
  }, [dateResult.dateKey]);

  useEffect(() => {
    if (!dateResult.dateKey) {
      setDayTodos([]);
      setIsLoading(false);
      setLoadError(dateResult.error);
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    const loadTodos = async () => {
      try {
        const allTodos = await getAll();
        const todosForDate = allTodos.filter((todo) => getTodoDateKey(todo) === dateResult.dateKey);
        setDayTodos(sortDayTodos(todosForDate));
      } catch (error) {
        setLoadError(`Could not load tasks: ${getErrorMessage(error)}`);
      } finally {
        setIsLoading(false);
      }
    };

    void loadTodos();
  }, [dateResult.dateKey, dateResult.error]);

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen options={{ title: selectedDateTitle }} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedView style={styles.header}>
            <ThemedText type="small" themeColor="textSecondary">
              Day detail
            </ThemedText>
            <ThemedText type="subtitle" style={styles.title}>
              {selectedDateTitle}
            </ThemedText>
          </ThemedView>

          {isLoading ? (
            <ThemedView type="backgroundElement" style={styles.statusCard}>
              <ActivityIndicator />
              <ThemedText type="small" themeColor="textSecondary">
                Loading tasks...
              </ThemedText>
            </ThemedView>
          ) : null}

          {!isLoading && loadError ? (
            <ThemedView type="backgroundElement" style={styles.statusCard}>
              <ThemedText type="small" style={styles.errorText}>
                {loadError}
              </ThemedText>
            </ThemedView>
          ) : null}

          {!isLoading && !loadError && dayTodos.length === 0 ? (
            <ThemedView type="backgroundElement" style={styles.statusCard}>
              <ThemedText type="small" themeColor="textSecondary">
                No tasks scheduled for this day.
              </ThemedText>
            </ThemedView>
          ) : null}

          {!isLoading && !loadError ? (
            <ThemedView style={styles.list}>
              {dayTodos.map((todo) => (
                <ThemedView key={todo.id} type="backgroundElement" style={styles.todoCard}>
                  <ThemedText style={[styles.todoTitle, todo.completed && styles.completedTitle]}>
                    {todo.title}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {todo.completed ? 'Completed' : 'Pending'}
                  </ThemedText>
                </ThemedView>
              ))}
            </ThemedView>
          ) : null}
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
    textTransform: 'capitalize',
  },
  statusCard: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
    alignItems: 'center',
  },
  list: {
    gap: Spacing.two,
  },
  todoCard: {
    borderRadius: 12,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  todoTitle: {
    fontFamily: Fonts.rounded,
    fontWeight: '600',
  },
  completedTitle: {
    textDecorationLine: 'line-through',
    opacity: 0.7,
  },
  errorText: {
    color: '#DC2626',
    textAlign: 'center',
  },
});
