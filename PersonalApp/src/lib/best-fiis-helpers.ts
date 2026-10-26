import { AssetType } from "./portfolio-helpers";

export interface BestFiisMonth {
  month: string;
  tickers: string[];
}

export interface BestFiiRow {
  ticker: string;
  points: number;
  appearances: number;
  lastAppearance: string;
  months: string[];
  status: "new" | "repeated" | "absent";
}

export interface BestFiisSnapshot {
  months: string[];
  referenceMonth: string | null;
  currentMonthPending: boolean;
  candidates: BestFiiRow[];
  ranking: BestFiiRow[];
}

const TICKER_PATTERN = /^[A-Z]{4}11\.SA$/;
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

function parseMonth(value: string): { year: number; month: number } {
  const match = MONTH_PATTERN.exec(value);
  if (!match) {
    throw new Error(`Mês inválido: "${value}". Informe no formato AAAA-MM.`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 1900 || year > 9999 || month < 1 || month > 12) {
    throw new Error(`Mês inválido: "${value}". O ano deve estar entre 1900 e 9999.`);
  }

  return { year, month };
}

export function getBestFiisMonths(currentMonth: string): string[] {
  const { year, month } = parseMonth(currentMonth);
  const currentIndex = year * 12 + month - 1;

  return Array.from({ length: 4 }, (_, index) => {
    const monthIndex = currentIndex - 3 + index;
    const windowYear = Math.floor(monthIndex / 12);
    const windowMonth = (monthIndex % 12) + 1;
    return `${String(windowYear).padStart(4, "0")}-${String(windowMonth).padStart(2, "0")}`;
  });
}

export function normalizeFiiTicker(ticker: string): string {
  const normalizedTicker = ticker.trim().toUpperCase();
  return normalizedTicker.endsWith(".SA") ? normalizedTicker : `${normalizedTicker}.SA`;
}

export function validateBestFiisMonth(
  month: string,
  tickers: readonly string[],
  currentMonth: string,
): BestFiisMonth {
  parseMonth(currentMonth);
  parseMonth(month);
  if (!getBestFiisMonths(currentMonth).includes(month)) {
    throw new Error(`O mês ${month} está fora da janela permitida.`);
  }
  if (!Array.isArray(tickers) || tickers.length !== 7) {
    throw new Error("A lista mensal deve conter exatamente 7 FIIs.");
  }

  const normalizedTickers = tickers.map((ticker) => {
    if (typeof ticker !== "string") {
      throw new Error("Cada ticker deve ser um texto válido no formato ABCD11.SA.");
    }
    const normalizedTicker = normalizeFiiTicker(ticker);
    if (!TICKER_PATTERN.test(normalizedTicker)) {
      throw new Error(`Ticker inválido: "${ticker}". Use o formato ABCD11.SA.`);
    }
    return normalizedTicker;
  });

  if (new Set(normalizedTickers).size !== normalizedTickers.length) {
    throw new Error("A lista não pode conter tickers duplicados.");
  }

  return { month, tickers: normalizedTickers };
}

export function buildBestFiisSnapshot(
  lists: readonly BestFiisMonth[],
  currentMonth: string,
): BestFiisSnapshot {
  const months = getBestFiisMonths(currentMonth);
  const windowMonths = new Set(months);
  const seenMonths = new Set<string>();
  const savedLists: BestFiisMonth[] = [];

  for (const list of lists) {
    parseMonth(list.month);
    if (seenMonths.has(list.month)) {
      throw new Error(`Já existe uma lista para o mês ${list.month}.`);
    }
    seenMonths.add(list.month);

    if (windowMonths.has(list.month)) {
      savedLists.push(validateBestFiisMonth(list.month, list.tickers, currentMonth));
    }
  }

  savedLists.sort((left, right) => left.month.localeCompare(right.month));
  const referenceMonth = savedLists.at(-1)?.month ?? null;
  const currentMonthPending = !savedLists.some((list) => list.month === currentMonth);
  const pointsByTicker = new Map<string, {
    points: number;
    appearances: number;
    lastAppearance: string;
    months: string[];
  }>();

  for (const list of savedLists) {
    const presentTickers = new Set(list.tickers);
    for (const ticker of pointsByTicker.keys()) {
      const current = pointsByTicker.get(ticker)!;
      if (presentTickers.has(ticker)) {
        current.points = current.points > 0 ? current.points + 1 : 1;
        current.appearances += 1;
        current.lastAppearance = list.month;
        current.months.push(list.month);
      } else {
        current.points = current.points > 0 ? 0 : current.points - 1;
      }
    }

    for (const ticker of list.tickers) {
      if (pointsByTicker.has(ticker)) continue;
      pointsByTicker.set(ticker, {
        points: 1,
        appearances: 1,
        lastAppearance: list.month,
        months: [list.month],
      });
    }
  }

  const referenceTickers = new Set(
    savedLists.find((list) => list.month === referenceMonth)?.tickers ?? [],
  );
  const candidates = Array.from(pointsByTicker, ([ticker, values]) => ({
    ticker,
    points: values.points,
    appearances: values.appearances,
    lastAppearance: values.lastAppearance,
    months: values.months,
    status: !referenceTickers.has(ticker)
      ? "absent" as const
      : values.appearances === 1
        ? "new" as const
        : "repeated" as const,
  })).sort((left, right) =>
    right.points - left.points
    || right.lastAppearance.localeCompare(left.lastAppearance)
    || left.ticker.localeCompare(right.ticker),
  );

  return {
    months,
    referenceMonth,
    currentMonthPending,
    candidates,
    ranking: candidates.slice(0, 15),
  };
}

export function isFiiOutsideRanking(
  asset: { type: number; ticker: string; quantity: number },
  snapshot: BestFiisSnapshot | null,
): boolean {
  if (asset.type !== AssetType.FII || !(asset.quantity > 0) || !snapshot || snapshot.candidates.length === 0) {
    return false;
  }
  const ticker = normalizeFiiTicker(asset.ticker);
  return !snapshot.ranking.some((row) => row.ticker === ticker);
}
