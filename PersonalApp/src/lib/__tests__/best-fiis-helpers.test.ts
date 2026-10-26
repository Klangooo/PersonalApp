import { describe, expect, it } from "vitest";
import {
  buildBestFiisSnapshot,
  getBestFiisMonths,
  isFiiOutsideRanking,
  normalizeFiiTicker,
  validateBestFiisMonth,
  type BestFiisMonth,
} from "../best-fiis-helpers";

const tickerAt = (index: number) =>
  `${String.fromCharCode(65 + Math.floor(index / 26))}${String.fromCharCode(65 + (index % 26))}AA11`;

const list = (month: string, tickers: string[]): BestFiisMonth => {
  const monthNumber = Number(month.slice(5));
  return {
    month,
    tickers: [
      ...tickers,
      ...Array.from({ length: 7 - tickers.length }, (_, index) => tickerAt(100 + monthNumber * 7 + index)),
    ],
  };
};

const candidate = (snapshot: ReturnType<typeof buildBestFiisSnapshot>, ticker: string) =>
  snapshot.candidates.find((row) => row.ticker === normalizeFiiTicker(ticker));

describe("getBestFiisMonths", () => {
  it("retorna quatro meses em ordem crescente e atravessa a virada do ano", () => {
    expect(getBestFiisMonths("2027-02")).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
  });

  it.each(["2026-00", "2026-13", "1899-12", "10000-01", "2026/10", " 2026-10"])(
    "rejeita mês inválido: %s",
    (month) => {
      expect(() => getBestFiisMonths(month)).toThrow();
    },
  );
});

describe("normalizeFiiTicker e validateBestFiisMonth", () => {
  it("normaliza espaços externos e caixa", () => {
    expect(normalizeFiiTicker("  hglg11 ")).toBe("HGLG11.SA");
    expect(normalizeFiiTicker(" vcjr11.sa ")).toBe("VCJR11.SA");
  });

  it("aceita VCJR11.SA no cadastro mensal", () => {
    const result = validateBestFiisMonth(
      "2026-10",
      ["VCJR11.SA", "HGLG11", "VISC11", "MXRF11", "KNRI11", "BCFF11", "XPLG11"],
      "2026-10",
    );
    expect(result.tickers[0]).toBe("VCJR11.SA");
  });

  it("aceita exatamente sete tickers válidos e os normaliza", () => {
    expect(validateBestFiisMonth(
      "2026-10",
      [" hglg11 ", "VISC11", "MXRF11", "KNRI11", "BCFF11", "XPLG11", "HFOF11"],
      "2026-10",
    )).toEqual({
      month: "2026-10",
      tickers: ["HGLG11.SA", "VISC11.SA", "MXRF11.SA", "KNRI11.SA", "BCFF11.SA", "XPLG11.SA", "HFOF11.SA"],
    });
  });

  it("rejeita quantidade menor que sete", () => {
    expect(() => validateBestFiisMonth("2026-10", ["HGLG11"], "2026-10")).toThrow();
  });

  it.each([
    ["ticker inválido", ["HGLG3"]],
    ["ticker vazio", ["   "]],
    ["duplicata após normalização", ["HGLG11", " hglg11 "]],
    ["duplicata com e sem sufixo", ["VCJR11", " vcjr11.sa "]],
  ])("rejeita %s", (_label, initialTickers) => {
    const tickers = [
      ...initialTickers,
      ...Array.from({ length: 7 - initialTickers.length }, (_, index) => tickerAt(index)),
    ];
    expect(() => validateBestFiisMonth("2026-10", tickers, "2026-10")).toThrow();
  });

  it("rejeita mês fora da janela ou futuro", () => {
    expect(() => validateBestFiisMonth("2026-06", Array.from({ length: 7 }, (_, i) => tickerAt(i)), "2026-10"))
      .toThrow();
    expect(() => validateBestFiisMonth("2026-11", Array.from({ length: 7 }, (_, i) => tickerAt(i)), "2026-10"))
      .toThrow();
  });
});

describe("buildBestFiisSnapshot", () => {
  it("retorna snapshot vazio quando não há listas", () => {
    expect(buildBestFiisSnapshot([], "2026-10")).toEqual({
      months: ["2026-07", "2026-08", "2026-09", "2026-10"],
      referenceMonth: null,
      currentMonthPending: true,
      candidates: [],
      ranking: [],
    });
  });

  it("ignora meses pendentes, usa a lista salva mais recente como referência e marca novos", () => {
    const snapshot = buildBestFiisSnapshot([list("2026-07", ["HGLG11"])], "2026-10");
    expect(snapshot.referenceMonth).toBe("2026-07");
    expect(snapshot.currentMonthPending).toBe(true);
    expect(snapshot.candidates).toHaveLength(7);
    expect(snapshot.candidates.every((row) => row.status === "new" && row.points === 1)).toBe(true);
  });

  it("aplica os exemplos de recorrência, ausências, retorno e meses pendentes", () => {
    const sequences = [
      { values: [true, true, true, true], points: 4, appearances: 4, status: "repeated" },
      { values: [false, false, true, true], points: 2, appearances: 2, status: "repeated" },
      { values: [false, false, false, true], points: 1, appearances: 1, status: "new" },
      { values: [true, true, true, false], points: 0, appearances: 3, status: "absent" },
      { values: [true, true, false, false], points: -1, appearances: 2, status: "absent" },
      { values: [true, false, false, false], points: -2, appearances: 1, status: "absent" },
      { values: [true, false, false, true], points: 1, appearances: 2, status: "repeated" },
      { values: [true, false, true, true], points: 2, appearances: 3, status: "repeated" },
    ] as const;

    for (const [index, sequence] of sequences.entries()) {
      const ticker = tickerAt(index);
      const months = ["2026-07", "2026-08", "2026-09", "2026-10"];
      const lists = months.map((month, monthIndex) =>
        list(month, sequence.values[monthIndex] ? [ticker] : []),
      );
      const row = candidate(buildBestFiisSnapshot(lists, "2026-10"), ticker);
      expect(row).toMatchObject({
        points: sequence.points,
        appearances: sequence.appearances,
        status: sequence.status,
      });
    }

    const withPendingMonth = buildBestFiisSnapshot([
      list("2026-07", ["HGLG11"]),
      list("2026-09", ["HGLG11"]),
    ], "2026-10");
    expect(candidate(withPendingMonth, "HGLG11")?.points).toBe(2);
    expect(withPendingMonth.referenceMonth).toBe("2026-09");
  });

  it("recalcula edições retroativas sem carregar saldo anterior à janela", () => {
    const snapshot = buildBestFiisSnapshot([
      list("2026-05", ["HGLG11"]),
      list("2026-07", ["HGLG11"]),
    ], "2026-10");
    expect(candidate(snapshot, "HGLG11")?.points).toBe(1);
    expect(candidate(snapshot, "HGLG11")?.months).toEqual(["2026-07"]);

    const edited = buildBestFiisSnapshot([
      list("2026-07", ["HGLG11"]),
      list("2026-08", ["HGLG11"]),
    ], "2026-10");
    expect(candidate(edited, "HGLG11")?.points).toBe(2);
  });

  it("ignora dados fora da janela e rejeita meses repetidos ou listas relevantes inválidas", () => {
    const outside = { month: "2026-06", tickers: [" inválida "] };
    expect(buildBestFiisSnapshot([outside, list("2026-10", ["HGLG11"])], "2026-10").candidates)
      .toHaveLength(7);
    expect(() => buildBestFiisSnapshot([
      list("2026-10", ["HGLG11"]),
      list("2026-10", ["VISC11"]),
    ], "2026-10")).toThrow();
    expect(() => buildBestFiisSnapshot([
      { month: "2026-10", tickers: ["HGLG3"] },
    ], "2026-10")).toThrow();
  });

  it("ordena por pontos, aparição mais recente e ticker, limitando o ranking a quinze", () => {
    const older = list("2026-07", ["ABCD11"]);
    const recent = list("2026-10", ["ZZZZ11", "AAAA11"]);
    const snapshot = buildBestFiisSnapshot([older, recent], "2026-10");
    expect(snapshot.candidates
      .filter(({ ticker }) => ["AAAA11.SA", "ZZZZ11.SA", "ABCD11.SA"].includes(ticker))
      .map(({ ticker }) => ticker)).toEqual(["AAAA11.SA", "ZZZZ11.SA", "ABCD11.SA"]);

    const tickers = Array.from({ length: 15 }, (_, index) => tickerAt(index));
    const topFifteen = buildBestFiisSnapshot([
      list("2026-07", tickers.slice(0, 7)),
      list("2026-08", tickers.slice(7, 14)),
      list("2026-09", tickers.slice(8, 15)),
    ], "2026-10");
    expect(topFifteen.candidates).toHaveLength(15);
    expect(topFifteen.ranking).toHaveLength(15);
  });

  it.each([
    [0, []],
    [7, [list("2026-10", Array.from({ length: 7 }, (_, index) => tickerAt(index)))]],
    [15, [
      list("2026-07", Array.from({ length: 7 }, (_, index) => tickerAt(index))),
      list("2026-08", Array.from({ length: 7 }, (_, index) => tickerAt(index + 7))),
      list("2026-09", Array.from({ length: 7 }, (_, index) => tickerAt(index + 8))),
    ]],
    [28, Array.from({ length: 4 }, (_, monthIndex) =>
      list(`2026-${String(monthIndex + 7).padStart(2, "0")}`,
        Array.from({ length: 7 }, (_, index) => tickerAt(monthIndex * 7 + index))),
    )],
  ])("trata %i candidatos distintos", (expected, lists) => {
    const actual = buildBestFiisSnapshot(lists as BestFiisMonth[], "2026-10");
    expect(actual.candidates).toHaveLength(expected);
    expect(actual.ranking).toHaveLength(Math.min(expected, 15));
  });
});

describe("isFiiOutsideRanking", () => {
  const snapshot = buildBestFiisSnapshot([list("2026-10", ["HGLG11"])], "2026-10");

  it("destaca somente FII com quantidade positiva fora do top 15", () => {
    expect(isFiiOutsideRanking({ type: 100000001, ticker: " FORA11 ", quantity: 1 }, snapshot)).toBe(true);
    expect(isFiiOutsideRanking({ type: 100000001, ticker: "hglg11", quantity: 1 }, snapshot)).toBe(false);
    expect(isFiiOutsideRanking({ type: 100000000, ticker: "FORA11", quantity: 1 }, snapshot)).toBe(false);
    expect(isFiiOutsideRanking({ type: 100000001, ticker: "FORA11", quantity: 0 }, snapshot)).toBe(false);
  });

  it("não destaca com snapshot nulo ou sem candidatos", () => {
    expect(isFiiOutsideRanking({ type: 100000001, ticker: "FORA11", quantity: 1 }, null)).toBe(false);
    const empty = buildBestFiisSnapshot([], "2026-10");
    expect(isFiiOutsideRanking({ type: 100000001, ticker: "FORA11", quantity: 1 }, empty)).toBe(false);
  });
});
