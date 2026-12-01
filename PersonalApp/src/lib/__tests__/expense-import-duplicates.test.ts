import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseCreditCardCsv } from "../csv-import";
import { detectExpenseImportDuplicates } from "../expense-import-duplicates";

const { read } = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/generated/services/Cr6ca_expensesService", () => ({
  Cr6ca_expensesService: { getAll: read },
}));
const rows = () => parseCreditCardCsv("Data;Estabelecimento;Valor;Parcela\n05/10/2026;Loja;R$ 50,00;1 de 3");
const expense = {
  cr6ca_expenseid: "e1", cr6ca_expense_date: "2026-10-05",
  cr6ca_amount: 50, cr6ca_expense_type: 100000001,
};
beforeEach(() => {
  vi.resetAllMocks();
  read.mockResolvedValue({ success: true, data: [] });
});
describe("CSV duplicate scan", () => {
  const installment = {
    ...expense, cr6ca_name: "LOJA", cr6ca_expense_type: 100000002,
    cr6ca_expense_date: "2026-03-05", cr6ca_installment_number: 1,
    cr6ca_total_installments: 3,
  };
  it("finds billing-date installments by merchant, total and value regardless of current number", async () => {
    read.mockResolvedValue({ success: true, data: [installment] });
    const input = parseCreditCardCsv("05/11/2026;Loja;R$ 50,00;2 de 3");
    expect((await detectExpenseImportDuplicates(input)).get(input[0].id)).toBe(1);
    expect(read.mock.calls[0][0].select).toContain("cr6ca_name");
    expect(read.mock.calls[0][0].select).toContain("cr6ca_total_installments");
  });
  it.each([49.9, 50.1, 49.99, 50])("includes differences of at most ten cents: %s", async amount => {
    read.mockResolvedValue({ success: true, data: [{ ...installment, cr6ca_amount: amount }] });
    expect((await detectExpenseImportDuplicates(rows())).size).toBe(1);
  });
  it.each([49.89, 50.11])("does not match differences above ten cents: %s", async amount => {
    read.mockResolvedValue({ success: true, data: [{ ...installment, cr6ca_amount: amount }] });
    expect(await detectExpenseImportDuplicates(rows())).toEqual(new Map());
  });
  it("normalizes the full merchant name", async () => {
    read.mockResolvedValue({ success: true, data: [{ ...installment, cr6ca_name: "  CAFÉ - CENTRAL " }] });
    const input = parseCreditCardCsv("05/11/2026;Cafe Central;R$ 50,00;2 de 3");
    expect((await detectExpenseImportDuplicates(input)).size).toBe(1);
  });
  it.each([
    { cr6ca_name: "Outra loja" },
    { cr6ca_total_installments: 4 },
    { cr6ca_total_installments: undefined },
    { cr6ca_name: "Loja Filial" },
    { cr6ca_name: "" },
    { cr6ca_expense_type: 100000001 },
  ])("rejects a primary match when identifiers differ: %j", async fields => {
    read.mockResolvedValue({ success: true, data: [{ ...installment, ...fields }] });
    expect(await detectExpenseImportDuplicates(rows())).toEqual(new Map());
  });
  it("does not apply the merchant rule to non-installment CSV rows", async () => {
    read.mockResolvedValue({ success: true, data: [installment] });
    expect(await detectExpenseImportDuplicates(parseCreditCardCsv("05/11/2026;Loja;R$ 50,00;"))).toEqual(new Map());
  });
  it("uses primary matches before the legacy date-and-value fallback", async () => {
    read.mockResolvedValue({ success: true, data: [installment, expense, { ...expense, cr6ca_expenseid: "e2" }] });
    const input = rows();
    expect((await detectExpenseImportDuplicates(input)).get(input[0].id)).toBe(1);
  });
  it("preserves date-and-value fallback when merchant and totals do not match", async () => {
    read.mockResolvedValue({ success: true, data: [{ ...expense, cr6ca_name: "Outro", cr6ca_total_installments: 8 }] });
    expect((await detectExpenseImportDuplicates(rows())).size).toBe(1);
  });
  it("detects repeated installment purchases inside the CSV across months", async () => {
    const input = parseCreditCardCsv("05/10/2026;Loja;R$ 50,00;1 de 3\n07/11/2026;LOJA;R$ 50,10;2 de 3");
    const hits = await detectExpenseImportDuplicates(input);
    expect(hits.has(input[0].id)).toBe(false);
    expect(hits.get(input[1].id)).toBe(1);
  });
  it("does not chain amount tolerance across nonmatching earlier rows", async () => {
    const input = parseCreditCardCsv("05/10/2026;Loja;R$ 50,00;1 de 3\n07/11/2026;Loja;R$ 50,10;2 de 3\n08/12/2026;Loja;R$ 50,20;3 de 3");
    const hits = await detectExpenseImportDuplicates(input);
    expect(hits.get(input[2].id)).toBe(1);
  });
  it("does not query an empty import", async () => {
    expect(await detectExpenseImportDuplicates([])).toEqual(new Map());
    expect(read).not.toHaveBeenCalled();
  });
  it("finds duplicates on the final page", async () => {
    read.mockResolvedValueOnce({ success: true, data: [], skipToken: "next" })
      .mockResolvedValueOnce({ success: true, data: [expense] });
    const input = rows();
    expect((await detectExpenseImportDuplicates(input)).get(input[0].id)).toBe(1);
    expect(read.mock.calls[1][0].skipToken).toBe("next");
  });
  it("includes remaining installments after the CSV date window", async () => {
    read.mockResolvedValue({ success: true, data: [{
      ...expense, cr6ca_expense_date: "2026-12-05", cr6ca_expense_type: 100000002,
      cr6ca_installment_number: 3,
    }] });
    const input = rows();
    expect((await detectExpenseImportDuplicates(input)).has(input[0].id)).toBe(true);
    expect(read.mock.calls[0][0].filter).toContain("or cr6ca_expense_type eq 100000002");
    expect(read.mock.calls[0][0].filter).toContain("statecode eq 0");
  });
  it("preserves date-plus-value matching rather than matching value alone", async () => {
    read.mockResolvedValue({ success: true, data: [
      { ...expense, cr6ca_amount: 49.99 },
      { ...expense, cr6ca_expense_date: "2026-10-06" },
    ] });
    expect(await detectExpenseImportDuplicates(rows())).toEqual(new Map());
  });
  it("only deselects later duplicate rows inside the CSV", async () => {
    const input = parseCreditCardCsv("05/10/2026;Loja;R$ 50,00;1 de 3\n05/10/2026;Outra loja;R$ 50,00;");
    const hits = await detectExpenseImportDuplicates(input);
    expect(hits.has(input[0].id)).toBe(false);
    expect(hits.get(input[1].id)).toBe(1);
  });
  it("does not accept a partial scan after a failed later page", async () => {
    read.mockResolvedValueOnce({ success: true, data: [expense], skipToken: "next" })
      .mockResolvedValueOnce({ success: false, error: { message: "offline" } });
    await expect(detectExpenseImportDuplicates(rows())).rejects.toThrow("offline");
  });
  it("rejects repeated pagination tokens", async () => {
    read.mockResolvedValue({ success: true, data: [], skipToken: "same" });
    await expect(detectExpenseImportDuplicates(rows())).rejects.toThrow(/pagina/i);
  });
  it("rejects malformed responses", async () => {
    read.mockResolvedValue({ success: true, data: null });
    await expect(detectExpenseImportDuplicates(rows())).rejects.toThrow(/duplic/i);
  });
});
