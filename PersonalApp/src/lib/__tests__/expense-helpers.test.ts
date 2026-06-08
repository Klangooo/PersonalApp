import { describe, it, expect } from "vitest";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import {
  ExpenseType,
  buildFixedOccurrences,
  buildInstallmentOccurrences,
  generateGroupId,
  topCategoryByExpense,
  totalInstallmentsAmount,
} from "../expense-helpers";

describe("generateGroupId", () => {
  it("returns a string in UUID format", () => {
    const id = generateGroupId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  });

  it("returns unique values across calls", () => {
    expect(generateGroupId()).not.toBe(generateGroupId());
  });
});

describe("buildFixedOccurrences", () => {
  it("November base crosses year boundary into following May", () => {
    const result = buildFixedOccurrences("2024-11-15", "g");
    expect(result).toHaveLength(7);
    expect(result.map((r) => r.date)).toEqual([
      "2024-11-15",
      "2024-12-15",
      "2025-01-15",
      "2025-02-15",
      "2025-03-15",
      "2025-04-15",
      "2025-05-15",
    ]);
  });

  it("January base generates Jan through Jul", () => {
    const result = buildFixedOccurrences("2025-01-10", "g");
    expect(result.map((r) => r.date)).toEqual([
      "2025-01-10",
      "2025-02-10",
      "2025-03-10",
      "2025-04-10",
      "2025-05-10",
      "2025-06-10",
      "2025-07-10",
    ]);
  });

  it("clamps day-of-month for shorter months (Jan 31 → Feb 28)", () => {
    const result = buildFixedOccurrences("2025-01-31", "g");
    expect(result[1].date).toBe("2025-02-28");
  });
});

describe("buildInstallmentOccurrences", () => {
  it("parcel 2/10 in May → parcel 1 in April, parcel 10 in next Jan", () => {
    const result = buildInstallmentOccurrences("2025-05-15", 2, 10, "g");
    expect(result).toHaveLength(10);
    expect(result[0]).toEqual({ date: "2025-04-15", installmentNumber: 1 });
    expect(result[1]).toEqual({ date: "2025-05-15", installmentNumber: 2 });
    expect(result[2]).toEqual({ date: "2025-06-15", installmentNumber: 3 });
    expect(result[9]).toEqual({ date: "2026-01-15", installmentNumber: 10 });
  });

  it("parcel 1/3 has no retroactive entries", () => {
    const result = buildInstallmentOccurrences("2025-03-10", 1, 3, "g");
    expect(result).toEqual([
      { date: "2025-03-10", installmentNumber: 1 },
      { date: "2025-04-10", installmentNumber: 2 },
      { date: "2025-05-10", installmentNumber: 3 },
    ]);
  });

  it("parcel 10/10 has 9 retroactive entries + 1 current", () => {
    const result = buildInstallmentOccurrences("2025-10-01", 10, 10, "g");
    expect(result).toHaveLength(10);
    expect(result[0]).toEqual({ date: "2025-01-01", installmentNumber: 1 });
    expect(result[9]).toEqual({ date: "2025-10-01", installmentNumber: 10 });
  });
});

const cat = (id: string, name: string): Cr6ca_categories =>
  ({ cr6ca_categoryid: id, cr6ca_name: name } as Cr6ca_categories);

const exp = (
  catId: string | undefined,
  amount: number,
  type: number = ExpenseType.Variavel
): Cr6ca_expenses =>
  ({
    _cr6ca_category_value: catId,
    cr6ca_amount: amount,
    cr6ca_expense_type: type,
  } as unknown as Cr6ca_expenses);

describe("topCategoryByExpense", () => {
  it("returns category with the highest sum", () => {
    const map = new Map<string, Cr6ca_categories>([
      ["a", cat("a", "Food")],
      ["b", cat("b", "Transport")],
    ]);
    const expenses = [exp("a", 100), exp("a", 50), exp("b", 200)];
    expect(topCategoryByExpense(expenses, map)).toEqual({
      name: "Transport",
      total: 200,
    });
  });

  it("returns null when expenses are empty", () => {
    expect(topCategoryByExpense([], new Map())).toBeNull();
  });

  it("ignores expenses without a category", () => {
    const map = new Map<string, Cr6ca_categories>([["a", cat("a", "Food")]]);
    const result = topCategoryByExpense(
      [exp(undefined, 999), exp("a", 10)],
      map
    );
    expect(result).toEqual({ name: "Food", total: 10 });
  });
});

describe("totalInstallmentsAmount", () => {
  it("sums only installment expenses, ignoring other types", () => {
    const expenses = [
      exp("a", 100, ExpenseType.Parcelada),
      exp("a", 50, ExpenseType.Fixa),
      exp("a", 25, ExpenseType.Variavel),
      exp("a", 200, ExpenseType.Parcelada),
    ];
    expect(totalInstallmentsAmount(expenses)).toBe(300);
  });

  it("returns 0 when no installment expenses present", () => {
    expect(totalInstallmentsAmount([exp("a", 10, ExpenseType.Fixa)])).toBe(0);
  });
});
