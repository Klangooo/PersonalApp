export interface CsvImportRow {
  /** Original CSV row index (for keying in UI) */
  id: number;
  /** Parsed date as YYYY-MM-DD */
  date: string;
  /** Merchant name from the CSV, preserving the importer's existing trim behavior */
  merchantName: string;
  /** Optional description from the fifth CSV column */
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

interface CsvRecord {
  fields: string[];
  line: number;
}

function tokenizeCsv(text: string): CsvRecord[] {
  const records: CsvRecord[] = [];
  let fields: string[] = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;
  let line = 1;
  let recordLine = 1;

  const finishRecord = () => {
    fields.push(field);
    records.push({ fields, line: recordLine });
    fields = [];
    field = "";
    afterQuote = false;
  };

  const malformedQuote = () =>
    new Error(`CSV inválido na linha ${recordLine}: aspas malformadas.`);

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += character;
        if (character === "\n") line += 1;
      }
      continue;
    }

    if (afterQuote) {
      if (character === ";") {
        fields.push(field);
        field = "";
        afterQuote = false;
      } else if (character === "\n") {
        finishRecord();
        line += 1;
        recordLine = line;
      } else {
        throw malformedQuote();
      }
      continue;
    }

    if (character === '"') {
      if (field.length !== 0) throw malformedQuote();
      inQuotes = true;
    } else if (character === ";") {
      fields.push(field);
      field = "";
    } else if (character === "\n") {
      finishRecord();
      line += 1;
      recordLine = line;
    } else {
      field += character;
    }
  }

  if (inQuotes) {
    throw new Error(`CSV inválido na linha ${recordLine}: aspas não fechadas.`);
  }
  if (fields.length > 0 || field.length > 0 || afterQuote) finishRecord();

  return records;
}

/**
 * Parses a credit-card statement CSV with format:
 *   Data;Estabelecimento;Valor;Parcela[;Descrição]
 *
 * Skips rows with:
 *  - negative amounts (payments / refunds)
 *  - header row
 *  - blank lines
 */
export function parseCreditCardCsv(rawText: string): CsvImportRow[] {
  // Remove BOM and normalize line endings
  const text = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: CsvImportRow[] = [];
  let id = 0;

  for (const record of tokenizeCsv(text)) {
    const { fields, line } = record;
    if (fields.length === 1 && fields[0].trim() === "") continue;
    const [rawDate, rawMerchantName, rawAmount, rawParcela, rawDescription] = fields;

    // Skip header
    if (rawDate.toLowerCase().includes("data")) continue;
    if (fields.length !== 4 && fields.length !== 5) {
      throw new Error(
        `CSV inválido na linha ${line}: quantidade inesperada de colunas (${fields.length}); esperado 4 ou 5.`
      );
    }

    const amount = parseAmount(rawAmount);
    // Skip negatives (payments, refunds) and NaN
    if (isNaN(amount) || amount <= 0) continue;

    const installment = parseInstallment(rawParcela);

    rows.push({
      id: id++,
      date: parseDate(rawDate),
      merchantName: rawMerchantName.trim(),
      description: rawDescription ?? "",
      amount,
      installmentNumber: installment?.installmentNumber,
      totalInstallments: installment?.totalInstallments,
      isInstallment: installment !== null,
    });
  }

  return rows;
}
