import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rules: vi.fn(), categories: vi.fn(), expenses: vi.fn(),
  create: vi.fn(), update: vi.fn(), remove: vi.fn(),
}));
vi.mock("@/generated/services/Cr6ca_merchantsService", () => ({
  Cr6ca_merchantsService: { getAll: mocks.rules },
}));
vi.mock("@/generated/services/Cr6ca_categoriesService", () => ({
  Cr6ca_categoriesService: { getAll: mocks.categories },
}));
vi.mock("@/generated/services/Cr6ca_expensesService", () => ({
  Cr6ca_expensesService: { getAll: mocks.expenses },
}));
vi.mock("@microsoft/power-apps/data", () => ({
  getClient: () => ({ createRecordAsync: mocks.create, updateRecordAsync: mocks.update, deleteRecordAsync: mocks.remove }),
}));
import { createMerchantSession, deleteMerchantRule, loadActiveExpenseCategories, loadMerchantSnapshot, saveMerchantRule } from "../merchant-data";

const category = { cr6ca_categoryid: "food", cr6ca_name: "Alimentação", cr6ca_type: 100000000, statecode: 0 };
const rule = { cr6ca_merchantid: "rule1", cr6ca_name: "CAFÉ CENTRAL", cr6ca_normalized_name: "cafe central", cr6ca_match_type: 100000000, _cr6ca_default_category_value: "food", statecode: 0 };
const ok = (data: unknown[], skipToken?: string) => ({ success: true, data, skipToken });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.rules.mockResolvedValue(ok([rule]));
  mocks.categories.mockResolvedValue(ok([category]));
  mocks.expenses.mockResolvedValue(ok([]));
});
describe("merchant data", () => {
  it("reloads all eligible category pages without dictionary or history dependencies", async () => {
    mocks.categories.mockResolvedValueOnce(ok([category], "next")).mockResolvedValueOnce(ok([{ ...category, cr6ca_categoryid: "travel" }]));
    expect(await loadActiveExpenseCategories()).toHaveLength(2);
    expect(mocks.categories.mock.calls[0][0].filter).toBe("statecode eq 0 and cr6ca_type eq 100000000");
    expect(mocks.categories.mock.calls[0][0].select).toEqual(expect.arrayContaining(["statecode", "cr6ca_type"]));
    expect(mocks.categories.mock.calls[1][0].skipToken).toBe("next");
    expect(mocks.rules).not.toHaveBeenCalled();
    expect(mocks.expenses).not.toHaveBeenCalled();
  });
  it("resolves defaults without querying history", async () => {
    const result = await createMerchantSession().search("Cafe Central");
    expect(result).toMatchObject({ status: "resolved", categoryId: "food", source: "default" });
    expect(mocks.expenses).not.toHaveBeenCalled();
  });
  it("finds a default on a later dictionary page without history", async () => {
    mocks.rules.mockResolvedValueOnce(ok([], "next")).mockResolvedValueOnce(ok([rule]));
    expect(await createMerchantSession().search("Cafe Central")).toMatchObject({ categoryId: "food", source: "default" });
    expect(mocks.rules.mock.calls[1][0].skipToken).toBe("next");
    expect(mocks.expenses).not.toHaveBeenCalled();
  });
  it("shares one historical read across unresolved names", async () => {
    mocks.rules.mockResolvedValue(ok([]));
    mocks.expenses.mockResolvedValue(ok([{ cr6ca_expenseid: "e1", cr6ca_name: "Cafe Central", _cr6ca_category_value: "food" }]));
    const session = createMerchantSession();
    const results = await Promise.all([session.search("Cafe Central"), session.search("Other")]);
    expect(results[0]).toMatchObject({ status: "resolved", categoryId: "food" });
    expect(results[1].status).toBe("unmatched");
    expect(mocks.expenses).toHaveBeenCalledTimes(1);
    expect(mocks.rules.mock.invocationCallOrder[0]).toBeLessThan(mocks.expenses.mock.invocationCallOrder[0]);
  });
  it("consumes all history pages and sees a conflict on the last page", async () => {
    mocks.rules.mockResolvedValue(ok([]));
    mocks.categories.mockResolvedValue(ok([category, { ...category, cr6ca_categoryid: "leisure" }]));
    mocks.expenses.mockResolvedValueOnce(ok([{ cr6ca_expenseid: "e1", cr6ca_name: "Store", _cr6ca_category_value: "food" }], "next"))
      .mockResolvedValueOnce(ok([{ cr6ca_expenseid: "e2", cr6ca_name: "Store", _cr6ca_category_value: "leisure" }]));
    expect(await createMerchantSession().search("Store")).toMatchObject({ status: "conflict", categoryIds: expect.arrayContaining(["food", "leisure"]) });
    expect(mocks.expenses.mock.calls[1][0].skipToken).toBe("next");
  });
  it("does not accept partial history after a page error", async () => {
    mocks.rules.mockResolvedValue(ok([]));
    mocks.expenses.mockResolvedValueOnce(ok([], "next")).mockResolvedValueOnce({ success: false, error: { message: "offline" } });
    await expect(createMerchantSession().search("Store")).rejects.toThrow("offline");
  });
  it("rejects repeated pagination tokens", async () => {
    mocks.rules.mockResolvedValue(ok([], "same"));
    await expect(loadMerchantSnapshot()).rejects.toThrow(/pagina/i);
  });
  it("rejects a malformed service response", async () => {
    mocks.rules.mockResolvedValue({ success: true, data: null });
    await expect(loadMerchantSnapshot()).rejects.toThrow();
  });
  it("does not silently fall back when dictionary fails", async () => {
    mocks.rules.mockRejectedValue(new Error("dictionary unavailable"));
    await expect(createMerchantSession().search("Store")).rejects.toThrow("dictionary unavailable");
    expect(mocks.expenses).not.toHaveBeenCalled();
  });
  it("retries failed history instead of caching failure", async () => {
    mocks.rules.mockResolvedValue(ok([]));
    mocks.expenses.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(ok([]));
    const session = createMerchantSession();
    await expect(session.search("Store")).rejects.toThrow();
    expect((await session.search("Store")).status).toBe("unmatched");
    expect(mocks.expenses).toHaveBeenCalledTimes(2);
  });
  it("falls back within the umbrella when its default is invalid", async () => {
    mocks.rules.mockResolvedValue(ok([{ ...rule, cr6ca_name: "AIRBNB *", cr6ca_normalized_name: "airbnb *", cr6ca_match_type: 100000001, _cr6ca_default_category_value: "inactive" }]));
    mocks.expenses.mockResolvedValue(ok([{ cr6ca_expenseid: "e1", cr6ca_name: "AIRBNB * 123", _cr6ca_category_value: "food" }]));
    const session = createMerchantSession();
    expect(await session.search("AIRBNB * 456")).toMatchObject({ status: "resolved", categoryId: "food", source: "history" });
    expect(session.warnings).toHaveLength(1);
  });
  it("rejects duplicate dictionary identities", async () => {
    mocks.rules.mockResolvedValue(ok([rule, { ...rule, cr6ca_merchantid: "rule2" }]));
    await expect(loadMerchantSnapshot()).rejects.toThrow(/duplic/i);
  });
  it("refuses a duplicate rather than overwriting another rule", async () => {
    await expect(saveMerchantRule({ name: "Cafe Central", matchType: "exact", defaultCategoryId: "food" })).rejects.toThrow(/cadastrad|duplic/i);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("surfaces write failures", async () => {
    mocks.update.mockResolvedValue({ success: false, error: { message: "write failed" } });
    await expect(saveMerchantRule({ id: "rule1", name: "Cafe Central", matchType: "exact", defaultCategoryId: "food" })).rejects.toThrow("write failed");
  });
  it("does not accept an invalid category before writing", async () => {
    await expect(saveMerchantRule({ id: "rule1", name: rule.cr6ca_name, matchType: "exact", defaultCategoryId: "inactive" })).rejects.toThrow(/ativa/i);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("reports a persisted write separately from a failed confirmation read", async () => {
    mocks.update.mockResolvedValue({ success: true });
    mocks.rules.mockResolvedValueOnce(ok([rule])).mockRejectedValueOnce(new Error("offline"));
    await expect(saveMerchantRule({ id: "rule1", name: rule.cr6ca_name, matchType: "exact", defaultCategoryId: null })).rejects.toThrow(/salvo.*confirmar/i);
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });
  it("does not announce deletion when a success response leaves the rule present", async () => {
    mocks.remove.mockResolvedValue({ success: true });
    await expect(deleteMerchantRule("rule1")).rejects.toThrow();
  });
  it("surfaces deletion failure and verifies successful absence", async () => {
    mocks.remove.mockResolvedValueOnce({ success: false, error: { message: "restricted" } }).mockResolvedValueOnce({ success: true });
    await expect(deleteMerchantRule("rule1")).rejects.toThrow("restricted");
    mocks.rules.mockResolvedValue(ok([]));
    await expect(deleteMerchantRule("rule1")).resolves.toBeUndefined();
  });
  it("clears a default with explicit null and verifies persistence", async () => {
    mocks.update.mockResolvedValue({ success: true });
    mocks.rules.mockResolvedValueOnce(ok([rule])).mockResolvedValueOnce(ok([{ ...rule, _cr6ca_default_category_value: null }]));
    await saveMerchantRule({ id: "rule1", name: "CAFÉ CENTRAL", matchType: "exact", defaultCategoryId: null });
    expect(mocks.update.mock.calls[0][2]["cr6ca_Default_Category@odata.bind"]).toBeNull();
  });
});
