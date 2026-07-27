import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

export async function triggerLightSuccessHaptic(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return null;
  }

  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    return null;
  } catch (error) {
    return `haptic feedback could not run (${getErrorMessage(error)}).`;
  }
}
