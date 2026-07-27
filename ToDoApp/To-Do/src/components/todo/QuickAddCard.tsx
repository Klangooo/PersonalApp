import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type QuickAddCardProps = {
  onAdd: (input: { title: string; scheduledAt?: string }) => Promise<void>;
};

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

export function QuickAddCard({ onAdd }: QuickAddCardProps) {
  const theme = useTheme();
  const inputRef = useRef<TextInput>(null);
  const [title, setTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showScheduleInputs, setShowScheduleInputs] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');

  const todayDate = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  const handleSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    const normalizedTitle = title.trim();

    if (normalizedTitle.length === 0) {
      setErrorMessage('Title is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const hasDate = scheduleDate.trim().length > 0;
      const hasTime = scheduleTime.trim().length > 0;

      if (!hasDate && hasTime) {
        throw new Error('Para definir horário, informe também a data (YYYY-MM-DD).');
      }

      const scheduledAt = hasDate
        ? `${scheduleDate.trim()}T${hasTime ? scheduleTime.trim() : '09:00'}:00`
        : undefined;

      await onAdd({ title: normalizedTitle, scheduledAt });
      setTitle('');
      setScheduleDate('');
      setScheduleTime('');
      setShowScheduleInputs(false);
      inputRef.current?.focus();
    } catch (error) {
      setErrorMessage(`Could not add task: ${getErrorMessage(error)}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="default" style={styles.title}>
        Quick add
      </ThemedText>

      <TextInput
        ref={inputRef}
        value={title}
        onChangeText={(text) => {
          setTitle(text);
          if (errorMessage) {
            setErrorMessage(null);
          }
        }}
        style={[
          styles.input,
          {
            color: theme.text,
            borderColor: theme.backgroundSelected,
          },
        ]}
        placeholder="What do you need to do?"
        placeholderTextColor={theme.textSecondary}
        returnKeyType="done"
        onSubmitEditing={() => {
          void handleSubmit();
        }}
      />

      <ThemedView style={styles.actionsRow}>
        <Pressable
          onPress={() => {
            setShowScheduleInputs(false);
            setScheduleDate('');
            setScheduleTime('');
          }}
          style={({ pressed }) => [
            styles.todayChip,
            { opacity: pressed ? 0.85 : 1 },
            !showScheduleInputs && styles.todayChipSelected,
          ]}>
          <ThemedText type="small" style={styles.todayChipText}>
            ● Hoje
          </ThemedText>
        </Pressable>

        <Pressable
          onPress={() => {
            setShowScheduleInputs(true);
            if (scheduleDate.trim().length === 0) {
              setScheduleDate(todayDate);
            }
          }}
          style={({ pressed }) => [
            styles.todayChip,
            { opacity: pressed ? 0.85 : 1 },
            showScheduleInputs && styles.todayChipSelected,
          ]}>
          <ThemedText type="small" style={styles.todayChipText}>
            ◷ Data/Hora
          </ThemedText>
        </Pressable>

        <Pressable
          onPress={() => {
            void handleSubmit();
          }}
          disabled={isSubmitting}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: pressed ? '#0F766E' : '#0D9488' },
            isSubmitting && styles.addButtonDisabled,
          ]}>
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <ThemedText type="smallBold" style={styles.addButtonText}>
              ✓ Add
            </ThemedText>
          )}
        </Pressable>
      </ThemedView>

      {showScheduleInputs ? (
        <ThemedView style={styles.scheduleInputs}>
          <TextInput
            value={scheduleDate}
            onChangeText={setScheduleDate}
            style={[
              styles.input,
              styles.scheduleInput,
              {
                color: theme.text,
                borderColor: theme.backgroundSelected,
              },
            ]}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
          />
          <TextInput
            value={scheduleTime}
            onChangeText={setScheduleTime}
            style={[
              styles.input,
              styles.scheduleInput,
              {
                color: theme.text,
                borderColor: theme.backgroundSelected,
              },
            ]}
            placeholder="HH:mm (09:00 padrão)"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
          />
        </ThemedView>
      ) : null}

      {errorMessage ? (
        <ThemedText type="small" style={styles.errorText}>
          {errorMessage}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  title: {
    fontFamily: Fonts.rounded,
    fontWeight: '700',
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  todayChip: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
    justifyContent: 'center',
  },
  todayChipSelected: {
    borderWidth: 1,
    borderColor: '#0D9488',
  },
  todayChipText: {
    fontFamily: Fonts.rounded,
    fontWeight: '700',
  },
  scheduleInputs: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  scheduleInput: {
    flex: 1,
  },
  addButton: {
    minHeight: 44,
    minWidth: 112,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonDisabled: {
    opacity: 0.8,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontFamily: Fonts.rounded,
  },
  errorText: {
    color: '#DC2626',
  },
});
