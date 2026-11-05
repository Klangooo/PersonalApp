import { describe, expect, it } from "vitest";
import { parseCreditCardCsv } from "../csv-import";

describe("parseCreditCardCsv", () => {
  it("parses the legacy four-column format with an empty description", () => {
    expect(parseCreditCardCsv("30/10/2026;Mercado Central;R$ 150,00;")).toEqual([
      {
        id: 0,
        date: "2026-10-30",
        merchantName: "Mercado Central",
        description: "",
        amount: 150,
        installmentNumber: undefined,
        totalInstallments: undefined,
        isInstallment: false,
      },
    ]);
  });

  it("parses the optional fifth description column", () => {
    const [row] = parseCreditCardCsv(
      "30/10/2026;Mercado Central;R$ 150,00;;Compra da semana"
    );

    expect(row.merchantName).toBe("Mercado Central");
    expect(row.description).toBe("Compra da semana");
  });

  it("accepts an empty fifth description", () => {
    const [row] = parseCreditCardCsv("30/10/2026;Mercado Central;R$ 150,00;;");

    expect(row.description).toBe("");
  });

  it("preserves the merchant-name trim from the existing importer", () => {
    const [row] = parseCreditCardCsv("30/10/2026;  Mercado Central  ;R$ 150,00;");

    expect(row.merchantName).toBe("Mercado Central");
  });

  it("parses Brazilian currency with thousands separators", () => {
    const [row] = parseCreditCardCsv("30/10/2026;Loja;R$ 1.234,56;");

    expect(row.amount).toBe(1234.56);
  });

  it("preserves the existing date conversion", () => {
    const [row] = parseCreditCardCsv("5/2/2026;Loja;R$ 12,00;");

    expect(row.date).toBe("2026-02-05");
  });

  it("skips a header row", () => {
    const rows = parseCreditCardCsv(
      "Data;Estabelecimento;Valor;Parcela\n30/10/2026;Loja;R$ 12,00;"
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].merchantName).toBe("Loja");
  });

  it("accepts a UTF-8 BOM before the header", () => {
    const rows = parseCreditCardCsv(
      "\uFEFFData;Estabelecimento;Valor;Parcela\n30/10/2026;Loja;R$ 12,00;"
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].date).toBe("2026-10-30");
  });

  it("skips blank lines and normalizes CRLF line endings", () => {
    const rows = parseCreditCardCsv(
      "\r\n30/10/2026;Loja;R$ 12,00;\r\n\r\n31/10/2026;Outra;R$ 13,00;\r\n"
    );

    expect(rows.map((row) => row.merchantName)).toEqual(["Loja", "Outra"]);
  });

  it("skips negative amounts", () => {
    expect(parseCreditCardCsv("30/10/2026;Estorno;-R$ 12,00;")).toEqual([]);
  });

  it("skips zero amounts", () => {
    expect(parseCreditCardCsv("30/10/2026;Sem valor;R$ 0,00;")).toEqual([]);
  });

  it("skips invalid amounts as before", () => {
    expect(parseCreditCardCsv("30/10/2026;Inválido;valor;")).toEqual([]);
  });

  it("parses installment numbers", () => {
    const [row] = parseCreditCardCsv("30/10/2026;Loja;R$ 20,00;2 de 10");

    expect(row).toMatchObject({
      installmentNumber: 2,
      totalInstallments: 10,
      isInstallment: true,
    });
  });

  it("leaves non-installment values unset", () => {
    const [row] = parseCreditCardCsv("30/10/2026;Loja;R$ 20,00;à vista");

    expect(row).toMatchObject({
      installmentNumber: undefined,
      totalInstallments: undefined,
      isInstallment: false,
    });
  });

  it("keeps a semicolon inside a quoted description", () => {
    const [row] = parseCreditCardCsv(
      '30/10/2026;Mercado;R$ 150,00;;"Itens; limpeza"'
    );

    expect(row.description).toBe("Itens; limpeza");
  });

  it("decodes doubled quotes inside a quoted description", () => {
    const [row] = parseCreditCardCsv(
      '30/10/2026;Mercado;R$ 150,00;;"Item ""premium"""'
    );

    expect(row.description).toBe('Item "premium"');
  });

  it("preserves a newline inside a quoted description", () => {
    const [row] = parseCreditCardCsv(
      '30/10/2026;Mercado;R$ 150,00;;"Compra\ncomplementar"'
    );

    expect(row.description).toBe("Compra\ncomplementar");
  });

  it("assigns IDs only to imported rows", () => {
    const rows = parseCreditCardCsv(
      "30/10/2026;Estorno;-R$ 12,00;\n31/10/2026;Loja;R$ 13,00;"
    );

    expect(rows[0].id).toBe(0);
  });

  it("rejects a row with fewer than four columns and reports its line", () => {
    expect(() =>
      parseCreditCardCsv("Data;Estabelecimento;Valor;Parcela\n30/10/2026;Loja;R$ 12,00")
    ).toThrow(/linha 2.*colunas/i);
  });

  it("rejects a row with more than five columns and reports its line", () => {
    expect(() => parseCreditCardCsv("30/10/2026;Loja;R$ 12,00;;;extra")).toThrow(
      /linha 1.*colunas/i
    );
  });

  it("rejects an unclosed quoted field and reports its starting line", () => {
    expect(() =>
      parseCreditCardCsv('30/10/2026;Loja;R$ 12,00;\n31/10/2026;Loja;R$ 20,00;;"sem fim')
    ).toThrow(/linha 2.*aspas/i);
  });

  it("rejects a quote inside an unquoted field", () => {
    expect(() => parseCreditCardCsv('30/10/2026;Lo"ja;R$ 12,00;')).toThrow(
      /linha 1.*aspas/i
    );
  });

  it("rejects characters after a closing quote", () => {
    expect(() =>
      parseCreditCardCsv('30/10/2026;Loja;R$ 12,00;;"Descrição"x')
    ).toThrow(/linha 1.*aspas/i);
  });
});
