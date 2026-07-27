const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function assertValidDate(date: Date, source: string): Date {
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date/time value: ${source}`);
  }

  return date;
}

function toDate(input: Date | string): Date {
  if (input instanceof Date) {
    const clonedDate = new Date(input.getTime());
    return assertValidDate(clonedDate, String(input));
  }

  const parsedDate = new Date(input);
  return assertValidDate(parsedDate, input);
}

export function isToday(input: Date | string, referenceDate: Date = new Date()): boolean {
  const date = toDate(input);

  return (
    date.getFullYear() === referenceDate.getFullYear() &&
    date.getMonth() === referenceDate.getMonth() &&
    date.getDate() === referenceDate.getDate()
  );
}

export function isFuture(input: Date | string, referenceDate: Date = new Date()): boolean {
  const date = toDate(input);
  return date.getTime() > referenceDate.getTime();
}

export function normalizeDateTime(input: Date | string): Date {
  if (typeof input === 'string') {
    const dateOnlyMatch = DATE_ONLY_REGEX.exec(input.trim());

    if (dateOnlyMatch) {
      const [, year, month, day] = dateOnlyMatch;
      return assertValidDate(
        new Date(Number(year), Number(month) - 1, Number(day), 9, 0, 0, 0),
        input
      );
    }
  }

  return toDate(input);
}

export function validateFutureDateTime(
  input: Date | string,
  referenceDate: Date = new Date()
): Date {
  const normalizedDate = normalizeDateTime(input);

  if (!isFuture(normalizedDate, referenceDate)) {
    throw new Error('Date/time must be in the future.');
  }

  return normalizedDate;
}
