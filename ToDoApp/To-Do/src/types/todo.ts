export type Todo = {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
  scheduledAt?: string;
  reminderEnabled: boolean;
  reminderNotificationId?: string;
};
