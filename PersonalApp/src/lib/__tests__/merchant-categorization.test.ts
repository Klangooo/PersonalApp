import { describe, expect, it } from "vitest";
import {
  identifyMerchant,
  MerchantCategorizationError,
  normalizeMerchantName,
  normalizeMerchantPrefix,
  resolveMerchantCategory,
  resolveMerchantDefault,
  type HistoryExpense,
  type MerchantRule,
} from "../merchant-categorization";

const rule = (
  id: string,
  name: string,
  matchType: MerchantRule["matchType"],
  defaultCategoryId: string | null = null,
): MerchantRule => ({
  id,
  name,
  normalizedName:
    matchType === "exact"
      ? normalizeMerchantName(name)
      : normalizeMerchantPrefix(name),
  matchType,
  defaultCategoryId,
});

const validCategories = new Set(["food", "travel", "home"]);

describe("merchant name normalization", () => {
  it("normalizes exact names by case, accents, punctuation, and whitespace", () => {
    expect(normalizeMerchantName(" CAFÉ-Central  ")).toBe("cafe central");
    expect(normalizeMerchantName("Cafe Central")).toBe("cafe central");
  });

  it("keeps existing letter-number boundaries intact", () => {
    expect(normalizeMerchantName("Loja123")).toBe("loja123");
    expect(normalizeMerchantName("Loja 123")).toBe("loja 123");
  });

  it("preserves punctuation in literal prefixes", () => {
    expect(normalizeMerchantPrefix(" AIRBNB   * ")).toBe("airbnb *");
  });

  it.each(["", "   ", "!!!"])("rejects an empty exact key from %j", (name) => {
    expect(() => normalizeMerchantName(name)).toThrow(MerchantCategorizationError);
  });

  it("rejects an empty prefix key", () => {
    expect(() => normalizeMerchantPrefix("   ")).toThrow(
      MerchantCategorizationError,
    );
  });
});

describe("merchant identity recognition", () => {
  it.each([
    ["Cafe Central", "CAFÉ CENTRAL", "exact", true],
    [" Café-Central ", "Cafe Central", "exact", true],
    ["Mercado Centarl", "Mercado Central", "exact", false],
    ["Carrefur", "Carrefour", "exact", false],
    ["Loja 123", "Loja 124", "exact", false],
    ["Mercado Sol", "Mercado Sul", "exact", false],
    ["Amazon Prime", "Amazon", "exact", false],
    ["AIRBNB * ABC123", "AIRBNB *", "prefix", true],
    ["airbnb * XYZ789", "AIRBNB *", "prefix", true],
    ["AIRBNB XYZ789", "AIRBNB *", "prefix", false],
    ["PAGAMENTO AIRBNB * ABC123", "AIRBNB *", "prefix", false],
    ["AIRBNB * BR123", "AIRBNB * BR", "prefix", true],
  ] as const)(
    "matrix: %j against %j (%s), match=%s",
    (merchantName, reference, matchType, matches) => {
      const currentRule = rule("rule-1", reference, matchType);
      const identity = identifyMerchant(merchantName, [currentRule]);

      expect(identity.kind === matchType && identity.ruleId === currentRule.id).toBe(
        matches,
      );
      if (!matches) {
        expect(identity).toMatchObject({
          kind: "exact",
          key: normalizeMerchantName(merchantName),
          ruleId: null,
        });
      }
    },
  );

  it("prefers the longest matching prefix, even when it has no default", () => {
    const broad = rule("broad", "AIRBNB *", "prefix", "travel");
    const narrow = rule("narrow", "AIRBNB * BR", "prefix");

    expect(identifyMerchant("AIRBNB * BR123", [broad, narrow])).toMatchObject({
      kind: "prefix",
      key: "airbnb * br",
      ruleId: "narrow",
    });
  });

  it("prefers a matching prefix to an exact rule", () => {
    const exact = rule("exact", "AIRBNB * ABC123", "exact", "travel");
    const prefix = rule("prefix", "AIRBNB *", "prefix");

    expect(identifyMerchant("AIRBNB * ABC123", [exact, prefix])).toMatchObject({
      kind: "prefix",
      ruleId: "prefix",
    });
  });

  it("does not interpret prefix punctuation as a wildcard", () => {
    const prefix = rule("prefix", "AIRBNB *", "prefix");

    expect(identifyMerchant("AIRBNB X ABC123", [prefix])).toMatchObject({
      kind: "exact",
      ruleId: null,
    });
  });

  it("uses the original query as the label for an unknown exact identity", () => {
    expect(identifyMerchant("  Free form Shop  ", [])).toMatchObject({
      kind: "exact",
      key: "free form shop",
      ruleId: null,
      label: "  Free form Shop  ",
    });
  });
});

describe("merchant rule validation", () => {
  it("rejects a rule whose stored key disagrees with its name", () => {
    const invalidRule = {
      ...rule("rule-1", "Cafe Central", "exact"),
      normalizedName: "cafe",
    };

    expect(() => identifyMerchant("Cafe Central", [invalidRule])).toThrow(
      /normalizedName/i,
    );
  });

  it("rejects duplicate identities for the same match type", () => {
    const first = rule("rule-1", "CAFÉ CENTRAL", "exact");
    const duplicate = rule("rule-2", "Cafe-Central", "exact");

    expect(() => identifyMerchant("Cafe Central", [first, duplicate])).toThrow(
      /duplicate/i,
    );
  });

  it("allows exact and prefix rules to share the same normalized key", () => {
    const exact = rule("exact", "AIRBNB *", "exact");
    const prefix = rule("prefix", "AIRBNB *", "prefix");

    expect(identifyMerchant("AIRBNB * XYZ", [exact, prefix])).toMatchObject({
      kind: "prefix",
      ruleId: "prefix",
    });
  });
});

describe("merchant category defaults and history", () => {
  it("resolves an explicit valid default without consulting history", () => {
    const decision = resolveMerchantDefault(
      "Cafe Central",
      [rule("rule-1", "CAFÉ CENTRAL", "exact", "food")],
      validCategories,
    );

    expect(decision).toMatchObject({
      needsHistory: false,
      resolution: {
        status: "resolved",
        source: "default",
        categoryId: "food",
      },
      warnings: [],
    });
  });

  it("does not fall through to a shorter prefix or exact default when the winner has none", () => {
    const rules = [
      rule("exact", "AIRBNB * BR123", "exact", "travel"),
      rule("broad", "AIRBNB *", "prefix", "travel"),
      rule("narrow", "AIRBNB * BR", "prefix"),
    ];

    expect(
      resolveMerchantDefault("AIRBNB * BR123", rules, validCategories),
    ).toMatchObject({
      needsHistory: true,
      resolution: null,
      identity: { kind: "prefix", ruleId: "narrow" },
      warnings: [],
    });
  });

  it("uses prefix history instead of an exact default when the prefix has no default", () => {
    const rules = [
      rule("exact", "AIRBNB * ABC123", "exact", "travel"),
      rule("prefix", "AIRBNB *", "prefix"),
    ];
    const history: HistoryExpense[] = [
      { id: "1", merchantName: "AIRBNB * ABC123", categoryId: "food" },
    ];

    expect(
      resolveMerchantCategory("AIRBNB * ABC123", rules, history, validCategories),
    ).toMatchObject({
      status: "resolved",
      categoryId: "food",
      source: "history",
      identity: { kind: "prefix", ruleId: "prefix" },
    });
  });

  it("uses history rather than a shorter default when the winning prefix default is invalid", () => {
    const rules = [
      rule("broad", "AIRBNB *", "prefix", "travel"),
      rule("narrow", "AIRBNB * BR", "prefix", "deleted-category"),
    ];
    const history: HistoryExpense[] = [
      { id: "1", merchantName: "AIRBNB * BR123", categoryId: "food" },
    ];

    expect(
      resolveMerchantCategory("AIRBNB * BR123", rules, history, validCategories),
    ).toMatchObject({
      status: "resolved",
      categoryId: "food",
      source: "history",
      identity: { kind: "prefix", ruleId: "narrow" },
    });
  });

  it("ignores an invalid default, reports it, and requires history", () => {
    const decision = resolveMerchantDefault(
      "Cafe Central",
      [rule("rule-1", "Cafe Central", "exact", "deleted-category")],
      validCategories,
    );

    expect(decision).toMatchObject({
      needsHistory: true,
      resolution: null,
      warnings: [
        {
          code: "invalid-default-category",
          ruleId: "rule-1",
          categoryId: "deleted-category",
        },
      ],
    });
  });

  it("returns unmatched when history has no valid matching category", () => {
    const history: HistoryExpense[] = [
      { id: "1", merchantName: "Other Shop", categoryId: "food" },
      { id: "2", merchantName: "Cafe Central", categoryId: "deleted-category" },
      { id: "3", merchantName: "Cafe Central", categoryId: null },
    ];

    expect(
      resolveMerchantCategory("Cafe Central", [], history, validCategories),
    ).toMatchObject({
      status: "unmatched",
      identity: { kind: "exact", key: "cafe central" },
    });
  });

  it("resolves one distinct valid history category without frequency weighting", () => {
    const history: HistoryExpense[] = [
      { id: "1", merchantName: "Cafe Central", categoryId: "food" },
      { id: "2", merchantName: "CAFÉ CENTRAL", categoryId: "food" },
      { id: "3", merchantName: "Cafe Central", categoryId: "deleted-category" },
    ];

    expect(
      resolveMerchantCategory("Cafe Central", [], history, validCategories),
    ).toMatchObject({
      status: "resolved",
      source: "history",
      categoryId: "food",
    });
  });

  it("returns a conflict for multiple distinct valid history categories", () => {
    const history: HistoryExpense[] = [
      { id: "1", merchantName: "Cafe Central", categoryId: "travel" },
      { id: "2", merchantName: "Cafe Central", categoryId: "food" },
      { id: "3", merchantName: "Cafe Central", categoryId: "travel" },
    ];

    expect(
      resolveMerchantCategory("Cafe Central", [], history, validCategories),
    ).toMatchObject({
      status: "conflict",
      categoryIds: ["food", "travel"],
    });
  });

  it("uses all historical names beginning with the selected prefix", () => {
    const rules = [
      rule("broad", "AIRBNB *", "prefix"),
      rule("narrow", "AIRBNB * BR", "prefix", "travel"),
    ];
    const history: HistoryExpense[] = [
      { id: "1", merchantName: "AIRBNB * BR123", categoryId: "food" },
      { id: "2", merchantName: "AIRBNB * XYZ789", categoryId: "travel" },
      { id: "3", merchantName: "PAYMENT AIRBNB * ABC", categoryId: "home" },
    ];

    expect(
      resolveMerchantCategory("AIRBNB * ABC123", rules, history, validCategories),
    ).toMatchObject({
      status: "conflict",
      identity: { kind: "prefix", ruleId: "broad" },
      categoryIds: ["food", "travel"],
    });
  });

  it("does not include exact-rule or subordinate-prefix history after a prefix wins", () => {
    const rules = [
      rule("exact", "AIRBNB * ABC123", "exact"),
      rule("broad", "AIRBNB *", "prefix"),
      rule("narrow", "AIRBNB * BR", "prefix"),
    ];
    const history: HistoryExpense[] = [
      { id: "1", merchantName: "AIRBNB * ABC123", categoryId: "travel" },
      { id: "2", merchantName: "AIRBNB * BR123", categoryId: "food" },
    ];

    expect(
      resolveMerchantCategory("AIRBNB * BR123", rules, history, validCategories),
    ).toMatchObject({
      status: "resolved",
      categoryId: "food",
      identity: { ruleId: "narrow" },
    });
  });
});
