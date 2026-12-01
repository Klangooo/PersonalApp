import { describe, expect, it } from "vitest";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import { ExpenseType } from "../expense-helpers";
import { buildExpenseSearchIndex, filterExpenseSearchIndex } from "../expense-search";

function expense(id: string, fields: Partial<Cr6ca_expenses> = {}): Cr6ca_expenses {
  return {
    cr6ca_expenseid: id, cr6ca_name: "Loja", ownerid: "owner", statecode: 0,
    "cr6ca_Category@odata.bind": "/cr6ca_categories(category)", ...fields,
  };
}

function search(rows: Cr6ca_expenses[], query: string) {
  return filterExpenseSearchIndex(buildExpenseSearchIndex(rows), query).map(row => row.cr6ca_expenseid);
}

describe("expense search", () => {
  it("matches merchant ignoring case and accents", () => {
    expect(search([expense("1", { cr6ca_name: "Café Central" })], "CAFE")).toEqual(["1"]);
  });
  it("matches only the description when merchant does not match", () => {
    expect(search([expense("1", { cr6ca_description: "Compra de café" })], "cafe")).toEqual(["1"]);
  });
  it("trims external whitespace", () => {
    expect(search([expense("1")], "  loja  ")).toEqual(["1"]);
  });
  it("does not split words across fields", () => {
    expect(search([expense("1", { cr6ca_name: "Mercado", cr6ca_description: "Central" })], "mercado central")).toEqual([]);
  });
  it("matches the full phrase within a single field", () => {
    expect(search([expense("1", { cr6ca_description: "No Mercado Central hoje" })], "mercado central")).toEqual(["1"]);
  });
  it("matches partial displayed dates and year", () => {
    const rows = [expense("1", { cr6ca_expense_date: "2026-11-05T00:00:00Z" })];
    expect(search(rows, "05/11")).toEqual(["1"]);
    expect(search(rows, "2026")).toEqual(["1"]);
  });
  it("uses purchase display date rather than installment occurrence", () => {
    const rows = [expense("1", {
      cr6ca_expense_date: "2026-11-05", cr6ca_expense_type: ExpenseType.Parcelada,
      cr6ca_installment_number: 2,
    })];
    expect(search(rows, "05/10")).toEqual(["1"]);
    expect(search(rows, "05/11")).toEqual([]);
  });
  it.each(["1.500,50", "1500,50", "1500.50", "R$ 1.500,50", "1500"])("matches monetary representation %s", query => {
    expect(search([expense("1", { cr6ca_amount: 1500.5 })], query)).toEqual(["1"]);
  });
  it("uses the same rounded cents as display", () => {
    expect(search([expense("1", { cr6ca_amount: 12.345 })], "12,35")).toEqual(["1"]);
  });
  it("does not match visual missing field markers", () => {
    expect(search([expense("1")], "—")).toEqual([]);
  });
  it("does not manufacture zero for absent amount", () => {
    expect(search([expense("1")], "0,00")).toEqual([]);
  });
  it("keeps zero amounts searchable", () => {
    expect(search([expense("1", { cr6ca_amount: 0 })], "0,00")).toEqual(["1"]);
  });
  it("preserves order and returns each row once", () => {
    const rows = [expense("2", { cr6ca_description: "loja" }), expense("1")];
    expect(search(rows, "loja")).toEqual(["2", "1"]);
    expect(rows.map(row => row.cr6ca_expenseid)).toEqual(["2", "1"]);
  });
  it.each(["", "  "])("restores all rows for empty query %j", query => {
    expect(search([expense("2"), expense("1")], query)).toEqual(["2", "1"]);
  });
  it("handles an empty dataset", () => {
    expect(search([], "loja")).toEqual([]);
  });
});
