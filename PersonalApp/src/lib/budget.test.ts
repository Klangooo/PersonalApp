import { describe, expect, it } from "vitest";
import type { Cr6ca_budgets } from "@/generated/models/Cr6ca_budgetsModel";
import type { Cr6ca_budgetcategories } from "@/generated/models/Cr6ca_budgetcategoriesModel";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import {
  buildBudgetCards,
  calculateUnplannedTotal,
  groupSpentByCategory,
  resolveCanonicalBudget,
} from "./budget";

const budget = (
  id: string,
  name: string,
  month: number | null,
  year: number | null
): Cr6ca_budgets =>
  ({
    cr6ca_budgetid: id,
    cr6ca_name: name,
    cr6ca_month: month ?? undefined,
    cr6ca_year: year ?? undefined,
  } as Cr6ca_budgets);

const category = (
  id: string,
  name: string,
  color = "#111827",
  icon = "Wallet"
): Cr6ca_categories =>
  ({
    cr6ca_categoryid: id,
    cr6ca_name: name,
    cr6ca_color: color,
    cr6ca_icon: icon,
  } as Cr6ca_categories);

const budgetCategory = (
  id: string,
  budgetId: string,
  categoryId: string,
  allocated: number,
  statecode: 0 | 1 = 0,
  categoryName?: string
): Cr6ca_budgetcategories =>
  ({
    cr6ca_budgetcategoryid: id,
    _cr6ca_budget_value: budgetId,
    _cr6ca_category_value: categoryId,
    cr6ca_allocated_amount: allocated,
    cr6ca_categoryname: categoryName,
    statecode,
  } as Cr6ca_budgetcategories);

const expense = (
  id: string,
  amount: number,
  categoryId?: string
): Cr6ca_expenses =>
  ({
    cr6ca_expenseid: id,
    cr6ca_amount: amount,
    _cr6ca_category_value: categoryId,
    statecode: 0,
  } as Cr6ca_expenses);

describe("resolveCanonicalBudget", () => {
  it('returns the record named "Orçamento Padrão" with month/year null', () => {
    const canonical = budget("b-2", "Orçamento Padrão", null, null);
    const monthly = budget("b-1", "Orçamento Padrão", 7, 2026);
    const other = budget("b-3", "Outro orçamento", null, null);

    expect(resolveCanonicalBudget([monthly, other, canonical])).toBe(canonical);
  });

  it("returns null when the canonical record is missing", () => {
    expect(resolveCanonicalBudget([budget("b-1", "Orçamento Padrão", 7, 2026)])).toBeNull();
  });
});

describe("groupSpentByCategory", () => {
  it("groups month expenses by category id", () => {
    const grouped = groupSpentByCategory([
      expense("e-1", 50, "cat-food"),
      expense("e-2", 75, "cat-food"),
      expense("e-3", 20, "cat-transport"),
      expense("e-4", 999),
    ]);

    expect(grouped.get("cat-food")).toBe(125);
    expect(grouped.get("cat-transport")).toBe(20);
    expect(grouped.has("")).toBe(false);
  });
});

describe("buildBudgetCards", () => {
  it("sorts by monthly utilization and assigns status flags", () => {
    const categories = [
      category("cat-food", "Alimentação", "#ef4444", "UtensilsCrossed"),
      category("cat-transport", "Transporte", "#3b82f6", "BusFront"),
      category("cat-fun", "Lazer", "#a855f7", "PartyPopper"),
      category("cat-zero", "Sem Alocação", "#6b7280", "Banana"),
      category("cat-unused", "Sem gasto", "#10b981", "Leaf"),
    ];

    const cards = buildBudgetCards(
      [
        budgetCategory("bc-food", "budget-1", "cat-food", 1000),
        budgetCategory("bc-transport", "budget-1", "cat-transport", 500),
        budgetCategory("bc-fun", "budget-1", "cat-fun", 200),
        budgetCategory("bc-zero", "budget-1", "cat-zero", 0),
        budgetCategory("bc-unused", "budget-1", "cat-unused", 300),
      ],
      categories,
      groupSpentByCategory([
        expense("e-1", 900, "cat-food"),
        expense("e-2", 1000, "cat-transport"),
        expense("e-3", 50, "cat-fun"),
        expense("e-4", 30, "cat-zero"),
      ])
    );

    expect(cards.map((card) => card.name)).toEqual([
      "Transporte",
      "Alimentação",
      "Lazer",
      "Sem Alocação",
      "Sem gasto",
    ]);

    expect(cards).toMatchObject([
      { categoryId: "cat-transport", status: "over", utilizationPct: 200 },
      { categoryId: "cat-food", status: "warning", utilizationPct: 90 },
      { categoryId: "cat-fun", status: "ok", utilizationPct: 25 },
      { categoryId: "cat-zero", status: "zero-allocation", utilizationPct: 0 },
      { categoryId: "cat-unused", status: "ok", utilizationPct: 0 },
    ]);
  });
});

describe("calculateUnplannedTotal", () => {
  it("groups expenses without category plus expenses from removed categories", () => {
    const expenses = [
      expense("e-1", 40),
      expense("e-2", 60, "cat-removed"),
      expense("e-3", 15, "cat-active"),
      expense("e-4", 25, "cat-removed"),
      expense("e-5", 10, "cat-active-2"),
    ];

    expect(calculateUnplannedTotal(expenses, ["cat-removed"])).toBe(125);
  });
});
