import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function formatDateBR(date: string | Date): string {
  if (typeof date === "string") {
    // Extract the date-only part to avoid UTC→local timezone shift (e.g. T00:00:00Z → previous day in UTC-3)
    const datePart = date.includes("T") ? date.slice(0, 10) : date;
    const [year, month, day] = datePart.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("pt-BR");
  }
  return date.toLocaleDateString("pt-BR");
}

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
