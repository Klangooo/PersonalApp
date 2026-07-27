import React, { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

type CalendarDay = {
  dateKey: string;
  dayNumber: number;
  taskCount: number;
};

export type FutureCalendarViewProps = {
  month: Date;
  taskCountByDate: Readonly<Record<string, number>>;
  onSelectDate: (date: string) => void;
};

function toDateKey(year: number, monthIndex: number, day: number): string {
  const month = String(monthIndex + 1).padStart(2, '0');
  const dayPart = String(day).padStart(2, '0');
  return `${year}-${month}-${dayPart}`;
}

function buildCalendarDays(month: Date, taskCountByDate: Readonly<Record<string, number>>): Array<CalendarDay | null> {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDayIndex = new Date(year, monthIndex, 1).getDay();
  const totalDaysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((firstDayIndex + totalDaysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const dayNumber = index - firstDayIndex + 1;
    if (dayNumber < 1 || dayNumber > totalDaysInMonth) {
      return null;
    }

    const dateKey = toDateKey(year, monthIndex, dayNumber);
    return {
      dateKey,
      dayNumber,
      taskCount: taskCountByDate[dateKey] ?? 0,
    };
  });
}

export function FutureCalendarView({ month, taskCountByDate, onSelectDate }: FutureCalendarViewProps) {
  const days = useMemo(() => buildCalendarDays(month, taskCountByDate), [month, taskCountByDate]);

  return (
    <ThemedView type="backgroundElement" style={styles.container}>
      <ThemedView style={styles.weekHeader}>
        {WEEKDAY_LABELS.map((weekday) => (
          <ThemedView key={weekday} style={styles.weekdayCell}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.weekdayLabel}>
              {weekday}
            </ThemedText>
          </ThemedView>
        ))}
      </ThemedView>

      <ThemedView style={styles.grid}>
        {days.map((day, index) => {
          if (day === null) {
            return <ThemedView key={`empty-${index}`} style={styles.dayCell} />;
          }

          return (
            <Pressable
              key={day.dateKey}
              style={({ pressed }) => [styles.dayCell, pressed && styles.dayCellPressed]}
              accessibilityRole="button"
              accessibilityLabel={`${day.dateKey}, ${day.taskCount} tarefas`}
              onPress={() => {
                onSelectDate(day.dateKey);
              }}>
              <ThemedText type="smallBold" style={styles.dayNumber}>
                {day.dayNumber}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.dayCount}>
                {day.taskCount}
              </ThemedText>
            </Pressable>
          );
        })}
      </ThemedView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  weekHeader: {
    flexDirection: 'row',
  },
  weekdayCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayLabel: {
    fontFamily: Fonts.rounded,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    minWidth: 44,
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  dayCellPressed: {
    opacity: 0.75,
  },
  dayNumber: {
    fontFamily: Fonts.rounded,
    fontWeight: '700',
    lineHeight: 18,
  },
  dayCount: {
    textAlign: 'center',
    minWidth: 16,
    lineHeight: 16,
  },
});
