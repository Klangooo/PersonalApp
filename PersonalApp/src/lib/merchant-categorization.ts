export type MerchantMatchType = "exact" | "prefix";

export interface MerchantRule {
  id: string;
  name: string;
  normalizedName: string;
  matchType: MerchantMatchType;
  defaultCategoryId: string | null;
}

export type MerchantIdentity =
  | { kind: "prefix"; key: string; ruleId: string; label: string }
  | { kind: "exact"; key: string; ruleId: string | null; label: string };

export type CategoryResolution =
  | {
      status: "resolved";
      identity: MerchantIdentity;
      categoryId: string;
      source: "default" | "history";
    }
  | { status: "unmatched"; identity: MerchantIdentity }
  | { status: "conflict"; identity: MerchantIdentity; categoryIds: string[] };

export interface HistoryExpense {
  id: string;
  merchantName: string;
  categoryId: string | null;
}

export type MerchantCategorizationErrorCode =
  | "invalid-name"
  | "invalid-rule"
  | "duplicate-identity"
  | "duplicate-rule-id";

export class MerchantCategorizationError extends Error {
  public readonly code: MerchantCategorizationErrorCode;

  constructor(
    code: MerchantCategorizationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "MerchantCategorizationError";
    this.code = code;
  }
}

export interface MerchantCategorizationWarning {
  code: "invalid-default-category";
  ruleId: string;
  categoryId: string;
}

export interface MerchantDefaultDecision {
  identity: MerchantIdentity;
  resolution: Extract<CategoryResolution, { status: "resolved" }> | null;
  needsHistory: boolean;
  warnings: MerchantCategorizationWarning[];
}

type ValidCategoryIds = ReadonlySet<string> | readonly string[];

const normalizeUnicode = (value: string): string =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function normalizeMerchantName(merchantName: string): string {
  if (typeof merchantName !== "string") {
    throw new MerchantCategorizationError(
      "invalid-name",
      "Merchant name must be a string.",
    );
  }

  const normalized = normalizeUnicode(merchantName)
    .replace(/[\p{P}\p{S}]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();

  if (!normalized) {
    throw new MerchantCategorizationError(
      "invalid-name",
      "Merchant name must contain letters or numbers after normalization.",
    );
  }
  return normalized;
}

export function normalizeMerchantPrefix(prefix: string): string {
  if (typeof prefix !== "string") {
    throw new MerchantCategorizationError(
      "invalid-name",
      "Merchant prefix must be a string.",
    );
  }

  const normalized = normalizeUnicode(prefix).replace(/\s+/gu, " ").trim();
  if (!normalized) {
    throw new MerchantCategorizationError(
      "invalid-name",
      "Merchant prefix must not be empty.",
    );
  }
  return normalized;
}

function invalidRule(message: string): MerchantCategorizationError {
  return new MerchantCategorizationError("invalid-rule", message);
}

function validateRules(rules: readonly MerchantRule[]): MerchantRule[] {
  if (!Array.isArray(rules)) {
    throw invalidRule("Merchant rules must be an array.");
  }

  const identities = new Set<string>();
  const ruleIds = new Set<string>();

  for (const rule of rules) {
    if (
      !rule ||
      typeof rule.id !== "string" ||
      !rule.id.trim() ||
      typeof rule.name !== "string" ||
      !rule.name.trim() ||
      (rule.matchType !== "exact" && rule.matchType !== "prefix") ||
      typeof rule.normalizedName !== "string" ||
      (rule.defaultCategoryId !== null &&
        typeof rule.defaultCategoryId !== "string")
    ) {
      throw invalidRule("Merchant rule has invalid required fields.");
    }

    let expectedName: string;
    try {
      expectedName =
        rule.matchType === "exact"
          ? normalizeMerchantName(rule.name)
          : normalizeMerchantPrefix(rule.name);
    } catch {
      throw invalidRule(`Merchant rule "${rule.id}" has an invalid name.`);
    }

    if (rule.normalizedName !== expectedName) {
      throw invalidRule(
        `Merchant rule "${rule.id}" has a normalizedName that does not match its name.`,
      );
    }
    if (ruleIds.has(rule.id)) {
      throw new MerchantCategorizationError(
        "duplicate-rule-id",
        `Duplicate merchant rule ID "${rule.id}".`,
      );
    }
    ruleIds.add(rule.id);

    const identity = `${rule.matchType}:${rule.normalizedName}`;
    if (identities.has(identity)) {
      throw new MerchantCategorizationError(
        "duplicate-identity",
        `Duplicate ${rule.matchType} merchant identity "${rule.normalizedName}".`,
      );
    }
    identities.add(identity);
  }

  return [...rules];
}

function identifyWithValidatedRules(
  merchantName: string,
  rules: readonly MerchantRule[],
): MerchantIdentity {
  const exactKey = normalizeMerchantName(merchantName);
  const prefixKey = normalizeMerchantPrefix(merchantName);
  const prefixRule = rules
    .filter(
      (rule) =>
        rule.matchType === "prefix" && prefixKey.startsWith(rule.normalizedName),
    )
    .sort((left, right) => right.normalizedName.length - left.normalizedName.length)[0];

  if (prefixRule) {
    return {
      kind: "prefix",
      key: prefixRule.normalizedName,
      ruleId: prefixRule.id,
      label: prefixRule.name,
    };
  }

  const exactRule = rules.find(
    (rule) => rule.matchType === "exact" && rule.normalizedName === exactKey,
  );
  return {
    kind: "exact",
    key: exactKey,
    ruleId: exactRule?.id ?? null,
    label: exactRule?.name ?? merchantName,
  };
}

export function identifyMerchant(
  merchantName: string,
  rules: readonly MerchantRule[],
): MerchantIdentity {
  return identifyWithValidatedRules(merchantName, validateRules(rules));
}

function categorySet(categoryIds: ValidCategoryIds): Set<string> {
  if (
    !categoryIds ||
    typeof (categoryIds as Iterable<string>)[Symbol.iterator] !== "function"
  ) {
    throw invalidRule("Valid category IDs must be an iterable collection.");
  }
  return new Set(
    [...categoryIds].filter(
      (categoryId): categoryId is string =>
        typeof categoryId === "string" && categoryId.trim().length > 0,
    ),
  );
}

export function resolveMerchantDefault(
  merchantName: string,
  rules: readonly MerchantRule[],
  validCategoryIds: ValidCategoryIds,
): MerchantDefaultDecision {
  const validatedRules = validateRules(rules);
  const categories = categorySet(validCategoryIds);
  const identity = identifyWithValidatedRules(merchantName, validatedRules);
  const selectedRule =
    identity.ruleId === null
      ? undefined
      : validatedRules.find((rule) => rule.id === identity.ruleId);

  if (!selectedRule || selectedRule.defaultCategoryId === null) {
    return {
      identity,
      resolution: null,
      needsHistory: true,
      warnings: [],
    };
  }

  if (categories.has(selectedRule.defaultCategoryId)) {
    return {
      identity,
      resolution: {
        status: "resolved",
        identity,
        categoryId: selectedRule.defaultCategoryId,
        source: "default",
      },
      needsHistory: false,
      warnings: [],
    };
  }

  return {
    identity,
    resolution: null,
    needsHistory: true,
    warnings: [
      {
        code: "invalid-default-category",
        ruleId: selectedRule.id,
        categoryId: selectedRule.defaultCategoryId,
      },
    ],
  };
}

function historyMatchesIdentity(
  historyExpense: HistoryExpense,
  identity: MerchantIdentity,
): boolean {
  if (typeof historyExpense.merchantName !== "string") return false;

  try {
    if (identity.kind === "prefix") {
      return normalizeMerchantPrefix(historyExpense.merchantName).startsWith(
        identity.key,
      );
    }
    return normalizeMerchantName(historyExpense.merchantName) === identity.key;
  } catch {
    return false;
  }
}

export function resolveMerchantCategory(
  merchantName: string,
  rules: readonly MerchantRule[],
  history: readonly HistoryExpense[],
  validCategoryIds: ValidCategoryIds,
): CategoryResolution {
  const defaultDecision = resolveMerchantDefault(
    merchantName,
    rules,
    validCategoryIds,
  );
  if (defaultDecision.resolution) return defaultDecision.resolution;

  const categories = categorySet(validCategoryIds);
  const matchingCategoryIds = new Set<string>();
  for (const expense of history) {
    if (
      expense &&
      historyMatchesIdentity(expense, defaultDecision.identity) &&
      typeof expense.categoryId === "string" &&
      categories.has(expense.categoryId)
    ) {
      matchingCategoryIds.add(expense.categoryId);
    }
  }

  const categoryIds = [...matchingCategoryIds].sort();
  if (categoryIds.length === 0) {
    return { status: "unmatched", identity: defaultDecision.identity };
  }
  if (categoryIds.length === 1) {
    return {
      status: "resolved",
      identity: defaultDecision.identity,
      categoryId: categoryIds[0],
      source: "history",
    };
  }
  return {
    status: "conflict",
    identity: defaultDecision.identity,
    categoryIds,
  };
}
