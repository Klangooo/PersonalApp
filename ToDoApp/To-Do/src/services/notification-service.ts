import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { NotificationPermissionsStatus } from 'expo-notifications';

import type { Todo } from '@/types/todo';

const DEFAULT_NOTIFICATION_CHANNEL_ID = 'todo-reminders';
const EXPO_GO_ANDROID_REMINDER_UNAVAILABLE_MESSAGE =
  'Reminders are unavailable in Expo Go on Android. Use a development build to enable notifications.';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function isPermissionGranted(status: NotificationPermissionsStatus): boolean {
  return status.granted || status.ios?.status === 3;
}

function isAndroidExpoGo(): boolean {
  return Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient';
}

async function loadNotificationsModule() {
  return import('expo-notifications');
}

function parseFutureScheduleDate(scheduledAt: string | undefined): Date {
  if (!scheduledAt) {
    throw new Error('Cannot schedule reminder: todo.scheduledAt is required.');
  }

  const scheduledDate = new Date(scheduledAt);

  if (Number.isNaN(scheduledDate.getTime())) {
    throw new Error(`Cannot schedule reminder: invalid scheduledAt value "${scheduledAt}".`);
  }

  if (scheduledDate.getTime() <= Date.now()) {
    throw new Error('Cannot schedule reminder: scheduledAt must be a future date/time.');
  }

  return scheduledDate;
}

async function ensureAndroidChannelConfigured(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  const Notifications = await loadNotificationsModule();

  try {
    await Notifications.setNotificationChannelAsync(DEFAULT_NOTIFICATION_CHANNEL_ID, {
      name: 'To-Do reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0D9488',
    });
  } catch (error) {
    throw new Error(`Failed to configure Android notification channel: ${getErrorMessage(error)}`);
  }
}

export async function requestPermissionsIfNeeded(): Promise<boolean> {
  if (isAndroidExpoGo()) {
    return false;
  }

  const Notifications = await loadNotificationsModule();
  let currentStatus: NotificationPermissionsStatus;

  try {
    currentStatus = await Notifications.getPermissionsAsync();
  } catch (error) {
    throw new Error(`Failed to read notification permissions: ${getErrorMessage(error)}`);
  }

  if (isPermissionGranted(currentStatus)) {
    return true;
  }

  let requestedStatus: NotificationPermissionsStatus;

  try {
    requestedStatus = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
  } catch (error) {
    throw new Error(`Failed to request notification permissions: ${getErrorMessage(error)}`);
  }

  return isPermissionGranted(requestedStatus);
}

export async function scheduleTodoReminder(todo: Pick<Todo, 'id' | 'title' | 'scheduledAt'>): Promise<string> {
  if (isAndroidExpoGo()) {
    throw new Error(EXPO_GO_ANDROID_REMINDER_UNAVAILABLE_MESSAGE);
  }

  const Notifications = await loadNotificationsModule();
  const scheduledDate = parseFutureScheduleDate(todo.scheduledAt);
  const permissionGranted = await requestPermissionsIfNeeded();

  if (!permissionGranted) {
    throw new Error('Cannot schedule reminder: notification permission was not granted.');
  }

  await ensureAndroidChannelConfigured();

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Lembrete de tarefa',
        body: todo.title,
        sound: true,
        data: {
          todoId: todo.id,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: scheduledDate,
        channelId: Platform.OS === 'android' ? DEFAULT_NOTIFICATION_CHANNEL_ID : undefined,
      },
    });
  } catch (error) {
    throw new Error(`Failed to schedule todo reminder: ${getErrorMessage(error)}`);
  }
}

export async function cancelTodoReminder(notificationId: string): Promise<void> {
  if (!notificationId) {
    throw new Error('Cannot cancel reminder: notificationId is required.');
  }

  const Notifications = await loadNotificationsModule();
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    throw new Error(`Failed to cancel todo reminder "${notificationId}": ${getErrorMessage(error)}`);
  }
}

export async function shouldRepromptNotificationPermissionOnAppOpen(): Promise<boolean> {
  if (isAndroidExpoGo()) {
    return false;
  }

  const Notifications = await loadNotificationsModule();
  let status: NotificationPermissionsStatus;

  try {
    status = await Notifications.getPermissionsAsync();
  } catch (error) {
    throw new Error(`Failed to read notification permissions for app-open re-prompt: ${getErrorMessage(error)}`);
  }

  return !isPermissionGranted(status);
}

export async function repromptNotificationPermissionOnAppOpen(): Promise<boolean> {
  if (isAndroidExpoGo()) {
    return false;
  }

  const shouldReprompt = await shouldRepromptNotificationPermissionOnAppOpen();

  if (!shouldReprompt) {
    return true;
  }

  return requestPermissionsIfNeeded();
}
