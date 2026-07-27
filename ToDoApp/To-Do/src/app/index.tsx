import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { QuickAddCard } from '@/components/todo/QuickAddCard';
import { TodayList } from '@/components/todo/TodayList';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';
import { useTodos } from '@/hooks/use-todos';
import { isToday } from '@/lib/todo-date-helpers';
import { triggerLightSuccessHaptic } from '@/services/haptics-service';
import type { Todo } from '@/types/todo';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function isTodayTodo(todo: Todo): boolean {
  return isToday(todo.scheduledAt ?? todo.createdAt);
}

function sortTodayTodos(todos: Todo[]): Todo[] {
  return [...todos].sort((left, right) => {
    if (left.completed !== right.completed) {
      return left.completed ? 1 : -1;
    }

    return new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
  });
}

export default function HomeScreen() {
  const { todos, isLoading, lastError, createTodo, completeTodo, deleteTodo } = useTodos();
  const [toggleError, setToggleError] = useState<{ todoId: string; message: string } | null>(null);
  const [togglingTodoId, setTogglingTodoId] = useState<string | null>(null);
  const [deletingTodoId, setDeletingTodoId] = useState<string | null>(null);
  const [hapticError, setHapticError] = useState<string | null>(null);

  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
      }).format(new Date()),
    []
  );

  const todayTodos = useMemo(() => sortTodayTodos(todos.filter(isTodayTodo)), [todos]);
  const listError = lastError?.operation === 'load' ? lastError.message : null;

  const handleQuickAdd = useCallback(async (input: { title: string; scheduledAt?: string }) => {
    await createTodo({
      title: input.title,
      scheduledAt: input.scheduledAt,
      reminderEnabled: Boolean(input.scheduledAt),
    });

    const feedbackError = await triggerLightSuccessHaptic();
    setHapticError(feedbackError ? `Task saved, but ${feedbackError}` : null);
  }, [createTodo]);

  const handleToggleTodo = useCallback(async (todoId: string) => {
    setTogglingTodoId(todoId);
    setToggleError(null);

    try {
      const targetTodo = todayTodos.find((todo) => todo.id === todoId);
      if (!targetTodo) {
        throw new Error('Task not found.');
      }

      if (targetTodo.completed) {
        return;
      }
      await completeTodo(todoId);

      const feedbackError = await triggerLightSuccessHaptic();
      setHapticError(feedbackError ? `Task completed, but ${feedbackError}` : null);
    } catch (error) {
      setToggleError({
        todoId,
        message: `Could not update task: ${getErrorMessage(error)}`,
      });
    } finally {
      setTogglingTodoId(null);
    }
  }, [completeTodo, todayTodos]);

  const handleDeleteTodo = useCallback(async (todoId: string) => {
    setDeletingTodoId(todoId);
    try {
      await deleteTodo(todoId);
    } catch (error) {
      setToggleError({
        todoId,
        message: `Could not delete task: ${getErrorMessage(error)}`,
      });
    } finally {
      setDeletingTodoId(null);
    }
  }, [deleteTodo]);

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedView style={styles.header}>
            <ThemedText type="small" themeColor="textSecondary">
              Today
            </ThemedText>
            <ThemedText type="subtitle" style={styles.title}>
              My Tasks
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.dateLabel}>
              {todayLabel}
            </ThemedText>
          </ThemedView>

          <QuickAddCard onAdd={handleQuickAdd} />
          {hapticError ? (
            <ThemedText type="small" style={styles.errorText}>
              {hapticError}
            </ThemedText>
          ) : null}

          <ThemedView style={styles.section}>
            <ThemedText type="default" style={styles.sectionTitle}>
              Today&apos;s list
            </ThemedText>

            {isLoading ? (
              <ThemedView style={styles.loadingContainer}>
                <ActivityIndicator />
                <ThemedText type="small" themeColor="textSecondary">
                  Loading tasks...
                </ThemedText>
              </ThemedView>
            ) : (
              <TodayList
                todos={todayTodos}
                togglingTodoId={togglingTodoId}
                deletingTodoId={deletingTodoId}
                toggleError={toggleError}
                onToggleTodo={handleToggleTodo}
                onDeleteTodo={handleDeleteTodo}
              />
            )}

            {listError ? (
              <ThemedText type="small" style={styles.errorText}>
                {listError}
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
  dateLabel: {
    textTransform: 'capitalize',
  },
  section: {
    gap: Spacing.two,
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
