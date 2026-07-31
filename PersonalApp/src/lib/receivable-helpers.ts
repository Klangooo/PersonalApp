import { IncomeType } from "./income-helpers";
import { formatBRL, monthKey } from "./utils";

export const RECEIVABLE_INCOME_SOURCE = "A Receber" as const;

export type ReceivableInstallmentStatus = "pending" | "overdue" | "received";

export interface ReceivableInstallment {
  agreementId: string;
  installmentNumber: number;
  totalInstallments: number;
  amount: number;
  dueDate: string;
  receivedDate?: string;
}

export interface BuildReceivableInstallmentsInput {
  agreementId: string;
  firstDueDate: string;
  totalAmount: number;
  totalInstallments: number;
}

export interface ReceivableAgreementSummary {
  pendingAmount: number;
  receivedAmount: number;
  remainingInstallments: number;
  overdueCount: number;
}

export interface ReceivableIncomePayloadInput {
  agreementName: string;
  debtorName: string;
  installmentNumber: number;
  totalInstallments: number;
  amount: number;
  receivedDate: string;
}

export interface ReceivableIncomePayload {
  cr6ca_name: string;
  cr6ca_amount: number;
  cr6ca_income_date: string;
  cr6ca_income_type: typeof IncomeType.Outro;
  cr6ca_source: typeof RECEIVABLE_INCOME_SOURCE;
  cr6ca_notes: string;
}

export interface ReceivablePaymentConfirmationState {
  receivedDate?: string;
  incomeId?: string;
}

export type ReceivablePaymentInputMode = "date" | "datetime-local";

function toCents(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100);
}

function centsToAmount(cents: number): number {
  return cents / 100;
}

function dateOnly(value: string): string {
  return value.includes("T") ? value.slice(0, 10) : value;
}

function dateFromDateOnly(value: string): Date {
  const [year, month, day] = dateOnly(value).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDateOnlyUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
    date.getUTCDate()
  ).padStart(2, "0")}`;
}

function formatDateOnly(value: string | Date): string {
  if (value instanceof Date) {
    return formatDateOnlyUtc(value);
  }
  return dateOnly(value);
}

function addMonthsClamped(baseDate: string, monthsToAdd: number): string {
  const [year, month, day] = dateOnly(baseDate).split("-").map(Number);
  const monthOffset = month - 1 + monthsToAdd;
  const targetYear = year + Math.floor(monthOffset / 12);
  const targetMonthIndex = ((monthOffset % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const targetDay = Math.min(day, lastDay);

  return `${targetYear}-${String(targetMonthIndex + 1).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`;
}

function normalizeIncomeDate(receivedDate: string): string {
  return normalizeReceivablePaymentDate(
    receivedDate,
    receivedDate.includes("T") ? "datetime-local" : "date"
  );
}

function hasTimezoneOffset(value: string): boolean {
  return /(?:[zZ]|[+-]\d{2}:\d{2})$/.test(value);
}

export function isReceivableInstallmentConfirmed(
  installment: ReceivablePaymentConfirmationState
): boolean {
  return Boolean(installment.receivedDate || installment.incomeId);
}

export function getDefaultReceivablePaymentDateInputValue(
  inputMode: ReceivablePaymentInputMode,
  now: Date = new Date()
): string {
  if (inputMode === "date") {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
  }

  const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localNow.toISOString().slice(0, 16);
}

export function normalizeReceivablePaymentDate(
  value: string,
  inputMode: ReceivablePaymentInputMode
): string {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    throw new Error("Informe uma data de recebimento válida.");
  }

  if (inputMode === "date" || !trimmedValue.includes("T")) {
    return `${dateOnly(trimmedValue)}T00:00:00Z`;
  }

  if (hasTimezoneOffset(trimmedValue)) {
    return trimmedValue;
  }

  const parsed = new Date(trimmedValue);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Informe uma data de recebimento válida.");
  }

  return parsed.toISOString();
}

export function buildReceivableInstallments({
  agreementId,
  firstDueDate,
  totalAmount,
  totalInstallments,
}: BuildReceivableInstallmentsInput): ReceivableInstallment[] {
  if (!Number.isInteger(totalInstallments) || totalInstallments < 1) {
    throw new Error("totalInstallments must be a positive integer");
  }
  if (totalAmount < 0) {
    throw new Error("totalAmount must be zero or positive");
  }

  const totalCents = toCents(totalAmount);
  const baseInstallmentCents = Math.floor(totalCents / totalInstallments);
  const remainderCents = totalCents - baseInstallmentCents * totalInstallments;

  const installments: ReceivableInstallment[] = [];
  for (let i = 0; i < totalInstallments; i++) {
    installments.push({
      agreementId,
      installmentNumber: i + 1,
      totalInstallments,
      amount: centsToAmount(baseInstallmentCents + (i < remainderCents ? 1 : 0)),
      dueDate: addMonthsClamped(firstDueDate, i),
    });
  }

  return installments;
}

export function getReceivableInstallmentStatus(
  installment: Pick<ReceivableInstallment, "dueDate" | "receivedDate">,
  referenceDate: string | Date = new Date()
): ReceivableInstallmentStatus {
  if (installment.receivedDate) {
    return "received";
  }

  const dueDateKey = formatDateOnly(installment.dueDate);
  const referenceDateKey = formatDateOnly(referenceDate);

  return dueDateKey < referenceDateKey ? "overdue" : "pending";
}

export function calculateReceivableAgreementSummary(
  installments: readonly ReceivableInstallment[],
  referenceDate: string | Date = new Date()
): ReceivableAgreementSummary {
  let pendingAmountCents = 0;
  let receivedAmountCents = 0;
  let remainingInstallments = 0;
  let overdueCount = 0;

  for (const installment of installments) {
    const status = getReceivableInstallmentStatus(installment, referenceDate);

    if (status === "received") {
      receivedAmountCents += toCents(installment.amount);
      continue;
    }

    pendingAmountCents += toCents(installment.amount);
    remainingInstallments += 1;

    if (status === "overdue") {
      overdueCount += 1;
    }
  }

  return {
    pendingAmount: centsToAmount(pendingAmountCents),
    receivedAmount: centsToAmount(receivedAmountCents),
    remainingInstallments,
    overdueCount,
  };
}

export function groupInstallmentsByAgreement<T extends { agreementId: string }>(
  installments: readonly T[]
): Map<string, T[]> {
  const grouped = new Map<string, T[]>();

  for (const installment of installments) {
    const bucket = grouped.get(installment.agreementId);
    if (bucket) {
      bucket.push(installment);
    } else {
      grouped.set(installment.agreementId, [installment]);
    }
  }

  return grouped;
}

export function buildReceivableIncomePayload(
  installment: ReceivableIncomePayloadInput
): ReceivableIncomePayload {
  const incomeDate = normalizeIncomeDate(installment.receivedDate);
  const receivedMonthKey = monthKey(dateFromDateOnly(installment.receivedDate));

  return {
    cr6ca_name: `${installment.agreementName} • Parcela ${installment.installmentNumber}/${installment.totalInstallments}`,
    cr6ca_amount: installment.amount,
    cr6ca_income_date: incomeDate,
    cr6ca_income_type: IncomeType.Outro,
    cr6ca_source: RECEIVABLE_INCOME_SOURCE,
    cr6ca_notes: `Recebido de ${installment.debtorName} em ${receivedMonthKey} (${formatBRL(
      installment.amount
    )}).`,
  };
}
