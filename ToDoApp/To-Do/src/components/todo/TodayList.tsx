import React from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';
import type { Todo } from '@/types/todo';

type TodayListProps = {
  todos: Todo[];
  togglingTodoId: string | null;
  deletingTodoId: string | null;
  toggleError: { todoId: string; message: string } | null;
  onToggleTodo: (todoId: string) => Promise<void>;
  onDeleteTodo: (todoId: string) => Promise<void>;
};

export function TodayList({
  todos,
  togglingTodoId,
  deletingTodoId,
  toggleError,
  onToggleTodo,
  onDeleteTodo,
}: TodayListProps) {
  if (todos.length === 0) {
    return (
      <ThemedView type="backgroundElement" style={styles.emptyCard}>
        <ThemedText type="small" themeColor="textSecondary">
          No tasks for today yet.
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.list}>
      {todos.map((todo) => {
        const isToggling = togglingTodoId === todo.id;
        const isDeleting = deletingTodoId === todo.id;
        const isErrorForItem = toggleError?.todoId === todo.id;

        return (
          <ThemedView key={todo.id} type="backgroundElement" style={styles.todoCard}>
            <Pressable
              style={({ pressed }) => [
                styles.todoButton,
                pressed && styles.pressed,
                todo.completed && styles.todoButtonCompleted,
              ]}
              onPress={() => {
                void onToggleTodo(todo.id);
              }}
              disabled={isToggling || todo.completed || isDeleting}>
              <ThemedView
                style={[
                  styles.checkbox,
                  todo.completed ? styles.checkboxCompleted : styles.checkboxPending,
                ]}>
                <ThemedText type="smallBold" style={styles.checkboxText}>
                  {todo.completed ? '✓' : ''}
                </ThemedText>
              </ThemedView>

              <ThemedText
                style={[styles.todoTitle, todo.completed ? styles.todoTitleCompleted : undefined]}>
                {todo.title}
              </ThemedText>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Excluir tarefa ${todo.title}`}
                onPress={() => {
                  void onDeleteTodo(todo.id);
                }}
                style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
                disabled={isDeleting || isToggling}>
                <ThemedText type="smallBold" style={styles.deleteButtonText}>
                  ✕
                </ThemedText>
              </Pressable>
            </Pressable>

            {isToggling || isDeleting ? (
            <ThemedText type="small" themeColor="textSecondary">
              {isDeleting ? 'Deleting...' : 'Updating...'}
            </ThemedText>
            ) : null}

            {isErrorForItem ? (
              <ThemedText type="small" style={styles.errorText}>
                {toggleError.message}
              </ThemedText>
            ) : null}
          </ThemedView>
        );
      })}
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
    gap: Spacing.two,
  },
  todoButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.8,
  },
  todoButtonCompleted: {
    opacity: 0.9,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxPending: {
    borderWidth: 2,
    borderColor: '#0D9488',
  },
  checkboxCompleted: {
    backgroundColor: '#0D9488',
  },
  checkboxText: {
    color: '#FFFFFF',
    lineHeight: 18,
  },
  todoTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: Fonts.rounded,
    fontWeight: '600',
  },
  todoTitleCompleted: {
    textDecorationLine: 'line-through',
    opacity: 0.7,
  },
  errorText: {
    color: '#DC2626',
  },
  deleteButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#F97316',
    fontFamily: Fonts.rounded,
  },
});
