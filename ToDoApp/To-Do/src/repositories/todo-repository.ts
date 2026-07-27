import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Todo } from '@/types/todo';

const TODO_STORAGE_KEY = '@todoapp/todos';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function isTodo(value: unknown): value is Todo {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<Todo>;

  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.completed === 'boolean' &&
    typeof candidate.createdAt === 'string' &&
    (candidate.scheduledAt === undefined || typeof candidate.scheduledAt === 'string') &&
    typeof candidate.reminderEnabled === 'boolean' &&
    (candidate.reminderNotificationId === undefined ||
      typeof candidate.reminderNotificationId === 'string')
  );
}

async function saveAll(todos: Todo[]): Promise<void> {
  try {
    await AsyncStorage.setItem(TODO_STORAGE_KEY, JSON.stringify(todos));
  } catch (error) {
    throw new Error(`Failed to save todos: ${getErrorMessage(error)}`);
  }
}

export async function getAll(): Promise<Todo[]> {
  let rawValue: string | null;

  try {
    rawValue = await AsyncStorage.getItem(TODO_STORAGE_KEY);
  } catch (error) {
    throw new Error(`Failed to read todos: ${getErrorMessage(error)}`);
  }

  if (rawValue === null) {
    return [];
  }

  let parsedValue: unknown;

  try {
    parsedValue = JSON.parse(rawValue) as unknown;
  } catch (error) {
    throw new Error(`Failed to parse todos: ${getErrorMessage(error)}`);
  }

  if (!Array.isArray(parsedValue) || !parsedValue.every(isTodo)) {
    throw new Error('Failed to parse todos: invalid todo data format.');
  }

  return parsedValue;
}

export async function upsert(todo: Todo): Promise<void> {
  const todos = await getAll();
  const existingIndex = todos.findIndex((item) => item.id === todo.id);

  if (existingIndex >= 0) {
    todos[existingIndex] = todo;
  } else {
    todos.push(todo);
  }

  await saveAll(todos);
}

export async function remove(todoId: string): Promise<void> {
  const todos = await getAll();
  const filteredTodos = todos.filter((todo) => todo.id !== todoId);

  await saveAll(filteredTodos);
}
