export interface CsvImportRow {
  /** Original CSV row index (for keying in UI) */
  id: number;
  /** Parsed date as YYYY-MM-DD */
  date: string;
  /** Merchant name as-is from CSV */
  description: string;
  /** Parsed amount (always positive) */
  amount: number;
  /** Installment number if "N de M", else undefined */
  installmentNumber?: number;
  /** Total installments if "N de M", else undefined */
  totalInstallments?: number;
  /** Whether this row is an installment purchase */
  isInstallment: boolean;
}

/** Parses "R$ 1.234,56" or "-R$ 1.234,56" → number (sign preserved). */
function parseAmount(raw: string): number {
  const cleaned = raw
    .replace(/R\$\s*/g, "")
    .replace(/\./g, "")
    .replace(",", ".")
    .trim();
  return parseFloat(cleaned);
}

/** Parses "DD/MM/YYYY" → "YYYY-MM-DD". */
function parseDate(raw: string): string {
  const [d, m, y] = raw.trim().split("/");
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

/** Parses "2 de 10" → { installmentNumber: 2, totalInstallments: 10 } or null. */
function parseInstallment(
  raw: string
): { installmentNumber: number; totalInstallments: number } | null {
  const match = /^(\d+)\s+de\s+(\d+)$/.exec(raw.trim());
  if (!match) return null;
  return {
    installmentNumber: parseInt(match[1], 10),
    totalInstallments: parseInt(match[2], 10),
  };
}

/**
 * Parses a credit-card statement CSV with format:
 *   Data;Estabelecimento;Valor;Parcela
 *
 * Skips rows with:
 *  - negative amounts (payments / refunds)
 *  - header row
 *  - blank lines
 */
export function parseCreditCardCsv(rawText: string): CsvImportRow[] {
  // Remove BOM and normalize line endings
  const text = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);

  const rows: CsvImportRow[] = [];
  let id = 0;

  for (const line of lines) {
    const parts = line.split(";");
    if (parts.length < 4) continue;
    const [rawDate, rawDesc, rawAmount, rawParcela] = parts;

    // Skip header
    if (rawDate.toLowerCase().includes("data")) continue;

    const amount = parseAmount(rawAmount);
    // Skip negatives (payments, refunds) and NaN
    if (isNaN(amount) || amount <= 0) continue;

    const installment = parseInstallment(rawParcela);

    rows.push({
      id: id++,
      date: parseDate(rawDate),
      description: rawDesc.trim(),
      amount,
      installmentNumber: installment?.installmentNumber,
      totalInstallments: installment?.totalInstallments,
      isInstallment: installment !== null,
    });
  }

  return rows;
}
