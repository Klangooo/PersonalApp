import { useCallback, useEffect, useState } from 'react';

import type { Todo } from '@/types/todo';
import {
  createTodo as createTodoAction,
  deleteTodo as deleteTodoAction,
  editTodo as editTodoAction,
  loadTodos as loadTodosAction,
  repromptReminderPermissionOnAppOpen,
  completeTodo as completeTodoAction,
  type CreateTodoInput,
  type EditTodoInput,
  TodoLifecycleError,
} from '@/services/todo-lifecycle-service';

type TodoAction = 'load' | 'create' | 'edit' | 'complete' | 'delete' | 'reprompt-permission';

export type UseTodosState = {
  todos: Todo[];
  isLoading: boolean;
  lastError: TodoLifecycleError | null;
  notificationPermissionGranted: boolean | null;
};

export type UseTodosActions = {
  refreshTodos: () => Promise<Todo[]>;
  createTodo: (input: CreateTodoInput) => Promise<Todo>;
  editTodo: (input: EditTodoInput) => Promise<Todo>;
  completeTodo: (todoId: string) => Promise<Todo>;
  deleteTodo: (todoId: string) => Promise<void>;
  repromptPermission: () => Promise<boolean>;
  clearError: () => void;
};

function toTypedError(error: unknown, fallbackOperation: TodoAction): TodoLifecycleError {
  if (error instanceof TodoLifecycleError) {
    return error;
  }

  const message = error instanceof Error ? error.message : String(error);
  return new TodoLifecycleError(fallbackOperation, message);
}

export function useTodos(): UseTodosState & UseTodosActions {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [lastError, setLastError] = useState<TodoLifecycleError | null>(null);
  const [notificationPermissionGranted, setNotificationPermissionGranted] = useState<boolean | null>(
    null
  );

  const runAction = useCallback(
    async <T,>(action: TodoAction, operation: () => Promise<T>): Promise<T> => {
      try {
        const result = await operation();
        setLastError(null);
        return result;
      } catch (error) {
        const typedError = toTypedError(error, action);
        setLastError(typedError);
        throw typedError;
      }
    },
    []
  );

  const refreshTodos = useCallback(async (): Promise<Todo[]> => {
    setIsLoading(true);
    try {
      const allTodos = await runAction('load', loadTodosAction);
      setTodos(allTodos);
      return allTodos;
    } finally {
      setIsLoading(false);
    }
  }, [runAction]);

  const repromptPermission = useCallback(async (): Promise<boolean> => {
    const permissionGranted = await runAction(
      'reprompt-permission',
      repromptReminderPermissionOnAppOpen
    );
    setNotificationPermissionGranted(permissionGranted);
    return permissionGranted;
  }, [runAction]);

  const createTodo = useCallback(
    async (input: CreateTodoInput): Promise<Todo> => {
      const createdTodo = await runAction('create', () => createTodoAction(input));
      setTodos((currentTodos) => [...currentTodos, createdTodo]);
      return createdTodo;
    },
    [runAction]
  );

  const editTodo = useCallback(
    async (input: EditTodoInput): Promise<Todo> => {
      const updatedTodo = await runAction('edit', () => editTodoAction(input));
      setTodos((currentTodos) =>
        currentTodos.map((todo) => (todo.id === updatedTodo.id ? updatedTodo : todo))
      );
      return updatedTodo;
    },
    [runAction]
  );

  const completeTodo = useCallback(
    async (todoId: string): Promise<Todo> => {
      const completedTodo = await runAction('complete', () => completeTodoAction(todoId));
      setTodos((currentTodos) =>
        currentTodos.map((todo) => (todo.id === completedTodo.id ? completedTodo : todo))
      );
      return completedTodo;
    },
    [runAction]
  );

  const deleteTodo = useCallback(
    async (todoId: string): Promise<void> => {
      await runAction('delete', () => deleteTodoAction(todoId));
      setTodos((currentTodos) => currentTodos.filter((todo) => todo.id !== todoId));
    },
    [runAction]
  );

  const clearError = useCallback(() => {
    setLastError(null);
  }, []);

  useEffect(() => {
    const initialize = async () => {
      await Promise.allSettled([refreshTodos(), repromptPermission()]);
    };

    void initialize();
  }, [refreshTodos, repromptPermission]);

  return {
    todos,
    isLoading,
    lastError,
    notificationPermissionGranted,
    refreshTodos,
    createTodo,
    editTodo,
    completeTodo,
    deleteTodo,
    repromptPermission,
    clearError,
  };
}
