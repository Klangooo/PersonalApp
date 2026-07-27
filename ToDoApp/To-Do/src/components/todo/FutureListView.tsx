import React from 'react';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';
import type { Todo } from '@/types/todo';

type ScheduledTodo = Todo & { scheduledAt: string };

type FutureListViewProps = {
  todos: ScheduledTodo[];
};

const scheduledAtFormatter = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function formatScheduledAt(scheduledAt: string): string {
  return scheduledAtFormatter.format(new Date(scheduledAt));
}

export function FutureListView({ todos }: FutureListViewProps) {
  if (todos.length === 0) {
    return (
      <ThemedView type="backgroundElement" style={styles.emptyCard}>
        <ThemedText type="small" themeColor="textSecondary">
          No future tasks scheduled.
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.list}>
      {todos.map((todo) => (
        <ThemedView key={todo.id} type="backgroundElement" style={styles.todoCard}>
          <ThemedText style={styles.todoTitle}>{todo.title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {formatScheduledAt(todo.scheduledAt)}
          </ThemedText>
        </ThemedView>
      ))}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.two,
  },
  emptyCard: {
    borderRadius: 12,
    padding: Spacing.three,
  },
  todoCard: {
    borderRadius: 12,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  todoTitle: {
    fontSize: 16,
    fontFamily: Fonts.rounded,
    fontWeight: '600',
  },
});
