import * as todoRepository from '@/repositories/todo-repository';
import {
  cancelTodoReminder,
  repromptNotificationPermissionOnAppOpen,
  requestPermissionsIfNeeded,
  scheduleTodoReminder,
} from '@/services/notification-service';
import { validateFutureDateTime } from '@/lib/todo-date-helpers';
import type { Todo } from '@/types/todo';

export type TodoLifecycleOperation =
  | 'load'
  | 'create'
  | 'edit'
  | 'complete'
  | 'delete'
  | 'reprompt-permission';

export class TodoLifecycleError extends Error {
  operation: TodoLifecycleOperation;

  constructor(operation: TodoLifecycleOperation, message: string) {
    super(message);
    this.name = 'TodoLifecycleError';
    this.operation = operation;
  }
}

export type CreateTodoInput = {
  title: string;
  scheduledAt?: string | null;
  reminderEnabled?: boolean;
};

export type EditTodoInput = {
  id: string;
  title?: string;
  scheduledAt?: string | null;
  reminderEnabled?: boolean;
};

const REMINDER_PERMISSION_ERROR_FRAGMENT = 'notification permission was not granted';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function createOperationError(operation: TodoLifecycleOperation, error: unknown): TodoLifecycleError {
  if (error instanceof TodoLifecycleError) {
    return error;
  }

  return new TodoLifecycleError(operation, getErrorMessage(error));
}

function createTodoId(): string {
  const cryptoApi = globalThis.crypto;

  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeScheduledAt(scheduledAt?: string | null): string | undefined {
  if (scheduledAt === undefined || scheduledAt === null || scheduledAt.trim().length === 0) {
    return undefined;
  }

  return validateFutureDateTime(scheduledAt).toISOString();
}

function normalizeTitle(title: string): string {
  const normalizedTitle = title.trim();

  if (normalizedTitle.length === 0) {
    throw new Error('Todo title is required.');
  }

  return normalizedTitle;
}

function requiresReminder(reminderEnabled: boolean, scheduledAt: string | undefined): boolean {
  return reminderEnabled && typeof scheduledAt === 'string';
}

function isPermissionDeniedError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.toLowerCase().includes(REMINDER_PERMISSION_ERROR_FRAGMENT)
  );
}

function assertReminderInput(reminderEnabled: boolean, scheduledAt: string | undefined): void {
  if (reminderEnabled && !scheduledAt) {
    throw new Error('Cannot enable reminder without a future scheduledAt value.');
  }
}

async function scheduleReminderIfPossible(
  todo: Pick<Todo, 'id' | 'title' | 'scheduledAt'>,
  reminderEnabled: boolean
): Promise<{ reminderEnabled: boolean; reminderNotificationId?: string }> {
  if (!requiresReminder(reminderEnabled, todo.scheduledAt)) {
    return {
      reminderEnabled: false,
      reminderNotificationId: undefined,
    };
  }

  const permissionGranted = await requestPermissionsIfNeeded();

  if (!permissionGranted) {
    return {
      reminderEnabled: false,
      reminderNotificationId: undefined,
    };
  }

  try {
    const reminderNotificationId = await scheduleTodoReminder(todo);
    return {
      reminderEnabled: true,
      reminderNotificationId,
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return {
        reminderEnabled: false,
        reminderNotificationId: undefined,
      };
    }

    throw error;
  }
}

async function getTodoOrThrow(todoId: string): Promise<Todo> {
  const todos = await todoRepository.getAll();
  const foundTodo = todos.find((todo) => todo.id === todoId);

  if (!foundTodo) {
    throw new Error(`Todo "${todoId}" was not found.`);
  }

  return foundTodo;
}

export async function loadTodos(): Promise<Todo[]> {
  try {
    return await todoRepository.getAll();
  } catch (error) {
    throw createOperationError('load', error);
  }
}

export async function createTodo(input: CreateTodoInput): Promise<Todo> {
  try {
    const scheduledAt = normalizeScheduledAt(input.scheduledAt);
    const reminderEnabled = input.reminderEnabled ?? Boolean(scheduledAt);
    assertReminderInput(reminderEnabled, scheduledAt);

    const baseTodo: Todo = {
      id: createTodoId(),
      title: normalizeTitle(input.title),
      completed: false,
      createdAt: new Date().toISOString(),
      scheduledAt,
      reminderEnabled,
    };

    const reminderState = await scheduleReminderIfPossible(baseTodo, reminderEnabled);
    const todo: Todo = {
      ...baseTodo,
      reminderEnabled: reminderState.reminderEnabled,
      reminderNotificationId: reminderState.reminderNotificationId,
    };

    await todoRepository.upsert(todo);
    return todo;
  } catch (error) {
    throw createOperationError('create', error);
  }
}

export async function editTodo(input: EditTodoInput): Promise<Todo> {
  try {
    const currentTodo = await getTodoOrThrow(input.id);
    const hasTitleUpdate = Object.prototype.hasOwnProperty.call(input, 'title');
    const title = hasTitleUpdate ? normalizeTitle(input.title ?? '') : currentTodo.title;
    const hasScheduledAtUpdate = Object.prototype.hasOwnProperty.call(input, 'scheduledAt');
    const scheduledAt = hasScheduledAtUpdate
      ? normalizeScheduledAt(input.scheduledAt)
      : currentTodo.scheduledAt;
    const reminderEnabled = input.reminderEnabled ?? currentTodo.reminderEnabled;
    assertReminderInput(reminderEnabled, scheduledAt);

    const scheduleChanged = currentTodo.scheduledAt !== scheduledAt;
    const shouldCancelOldReminder =
      typeof currentTodo.reminderNotificationId === 'string' &&
      (!reminderEnabled || !scheduledAt || scheduleChanged);

    if (shouldCancelOldReminder && currentTodo.reminderNotificationId) {
      await cancelTodoReminder(currentTodo.reminderNotificationId);
    }

    let reminderNotificationId = shouldCancelOldReminder
      ? undefined
      : currentTodo.reminderNotificationId;
    let reminderStateEnabled = reminderEnabled;

    if (requiresReminder(reminderEnabled, scheduledAt) && !reminderNotificationId) {
      const reminderState = await scheduleReminderIfPossible(
        {
          id: currentTodo.id,
          title,
          scheduledAt,
        },
        reminderEnabled
      );
      reminderNotificationId = reminderState.reminderNotificationId;
      reminderStateEnabled = reminderState.reminderEnabled;
    }

    const updatedTodo: Todo = {
      ...currentTodo,
      title,
      scheduledAt,
      reminderEnabled: reminderStateEnabled && Boolean(scheduledAt),
      reminderNotificationId,
    };

    await todoRepository.upsert(updatedTodo);
    return updatedTodo;
  } catch (error) {
    throw createOperationError('edit', error);
  }
}

export async function completeTodo(todoId: string): Promise<Todo> {
  try {
    const currentTodo = await getTodoOrThrow(todoId);

    if (currentTodo.reminderNotificationId) {
      await cancelTodoReminder(currentTodo.reminderNotificationId);
    }

    const completedTodo: Todo = {
      ...currentTodo,
      completed: true,
      reminderEnabled: false,
      reminderNotificationId: undefined,
    };

    await todoRepository.upsert(completedTodo);
    return completedTodo;
  } catch (error) {
    throw createOperationError('complete', error);
  }
}

export async function deleteTodo(todoId: string): Promise<void> {
  try {
    const currentTodo = await getTodoOrThrow(todoId);

    if (currentTodo.reminderNotificationId) {
      await cancelTodoReminder(currentTodo.reminderNotificationId);
    }

    await todoRepository.remove(todoId);
  } catch (error) {
    throw createOperationError('delete', error);
  }
}

export async function repromptReminderPermissionOnAppOpen(): Promise<boolean> {
  try {
    return await repromptNotificationPermissionOnAppOpen();
  } catch (error) {
    throw createOperationError('reprompt-permission', error);
  }
}
