import { beforeEach, describe, expect, it, vi } from "vitest";

const { getAll, update, create, remove } = vi.hoisted(() => ({
  getAll: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("../../generated/services/Cr6ca_appsettingsService", () => ({
  Cr6ca_appsettingsService: { getAll, update, delete: remove },
}));
vi.mock("@microsoft/power-apps/data", () => ({
  getClient: () => ({ createRecordAsync: create }),
}));

import { loadBestFiisMonths, saveBestFiisMonth } from "../best-fiis-data";

const tickers = ["HGLG11.SA", "KNRI11.SA", "MXRF11.SA", "VISC11.SA", "XPLG11.SA", "BTLG11.SA", "HSML11.SA"];
const id = "b35ff115-0000-8000-8000-000000202610";
function record(overrides: Record<string, unknown> = {}) {
  return {
    cr6ca_appsettingid: id,
    cr6ca_setting_key: "best_fiis_2026-10",
    cr6ca_setting_value: JSON.stringify(tickers),
    statecode: 0,
    ...overrides,
  };
}

describe("best-fiis-data", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAll.mockResolvedValue({ success: true, data: [] });
    create.mockResolvedValue({ success: true });
    update.mockResolvedValue({ success: true });
    remove.mockResolvedValue(undefined);
  });

  it("loads and validates monthly lists using only the four month keys", async () => {
    getAll.mockResolvedValue({ success: true, data: [record()] });
    expect(await loadBestFiisMonths("2026-10")).toEqual([{ month: "2026-10", tickers }]);
    const filter = getAll.mock.calls[0][0].filter;
    for (const month of ["2026-07", "2026-08", "2026-09", "2026-10"]) {
      expect(filter).toContain(`cr6ca_setting_key eq 'best_fiis_${month}'`);
    }
    expect(filter).not.toContain("2026-06");
    expect(filter).not.toContain("statecode eq 0");
  });

  it("canonicalizes legacy monthly lists without .SA when loading", async () => {
    getAll.mockResolvedValue({ success: true, data: [record({
      cr6ca_setting_value: JSON.stringify(tickers.map((ticker) => ticker.replace(".SA", ""))),
    })] });
    expect(await loadBestFiisMonths("2026-10")).toEqual([{ month: "2026-10", tickers }]);
  });

  it("allows an empty successful read", async () => {
    expect(await loadBestFiisMonths("2026-10")).toEqual([]);
  });

  it.each([
    { success: false, error: { message: "Sem conexão" } },
    { success: true, data: null },
  ])("does not disguise read failure as an empty list: %j", async (response) => {
    getAll.mockResolvedValue(response);
    await expect(loadBestFiisMonths("2026-10")).rejects.toThrow();
  });

  it.each([
    { cr6ca_setting_value: "{" },
    { cr6ca_setting_value: JSON.stringify(["HGLG11"]) },
    { cr6ca_setting_value: JSON.stringify({ tickers }) },
    { cr6ca_appsettingid: "unexpected-id" },
    { cr6ca_setting_key: "best_fiis_2026-06" },
    { statecode: 1 },
  ])("rejects corrupt or inconsistent persisted records: %j", async (override) => {
    getAll.mockResolvedValue({ success: true, data: [record(override)] });
    await expect(loadBestFiisMonths("2026-10")).rejects.toThrow();
  });

  it("rejects duplicated month records", async () => {
    getAll.mockResolvedValue({ success: true, data: [record(), record()] });
    await expect(loadBestFiisMonths("2026-10")).rejects.toThrow(/duplicad/i);
  });

  it("creates a whole list with a deterministic primary key and normalized tickers", async () => {
    const result = await saveBestFiisMonth(
      "2026-10",
      tickers.map((ticker) => ` ${ticker.replace(".SA", "").toLowerCase()} `),
      "2026-10",
    );
    expect(result).toEqual({ month: "2026-10", tickers });
    expect(create).toHaveBeenCalledExactlyOnceWith("cr6ca_appsettings", {
      cr6ca_appsettingid: id,
      cr6ca_name: "Melhores FIIs 2026-10",
      cr6ca_setting_key: "best_fiis_2026-10",
      cr6ca_setting_value: JSON.stringify(tickers),
    });
    expect(update).not.toHaveBeenCalled();
  });

  it("updates the same record without deleting/recreating", async () => {
    getAll.mockResolvedValue({ success: true, data: [record()] });
    const edited = [...tickers.slice(0, 6), "HGRU11.SA"];
    expect(await saveBestFiisMonth("2026-10", edited, "2026-10")).toEqual({ month: "2026-10", tickers: edited });
    expect(update).toHaveBeenCalledExactlyOnceWith(id, { cr6ca_setting_value: JSON.stringify(edited) });
    expect(create).not.toHaveBeenCalled();
  });

  it("removes a saved monthly selection when all seven fields are empty", async () => {
    getAll
      .mockResolvedValueOnce({ success: true, data: [record()] })
      .mockResolvedValueOnce({ success: true, data: [] });
    expect(await saveBestFiisMonth("2026-10", Array(7).fill(""), "2026-10")).toBeNull();
    expect(remove).toHaveBeenCalledExactlyOnceWith(id);
    expect(update).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("allows clearing an already empty month without deleting a record", async () => {
    expect(await saveBestFiisMonth("2026-10", Array(7).fill(" "), "2026-10")).toBeNull();
    expect(remove).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects a partially filled selection before reading or writing", async () => {
    await expect(saveBestFiisMonth(
      "2026-10",
      ["VCJR11.SA", "", "", "", "", "", ""],
      "2026-10",
    )).rejects.toThrow(/sete tickers|todos vazios/i);
    expect(getAll).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ["2026-10", tickers.slice(0, 6)],
    ["2026-10", [...tickers.slice(0, 6), "hglg11"]],
    ["2026-11", tickers],
    ["2026-06", tickers],
  ])("blocks invalid input before network: %s", async (month, input) => {
    await expect(saveBestFiisMonth(month, input, "2026-10")).rejects.toThrow();
    expect(getAll).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("does not write if the preflight query fails", async () => {
    getAll.mockResolvedValue({ success: false, error: { message: "Leitura falhou" } });
    await expect(saveBestFiisMonth("2026-10", tickers, "2026-10")).rejects.toThrow("Leitura falhou");
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("surfaces a create conflict instead of overwriting the other submission", async () => {
    create.mockResolvedValue({ success: false, error: { message: "Duplicate primary key" } });
    await expect(saveBestFiisMonth("2026-10", tickers, "2026-10")).rejects.toThrow("Duplicate primary key");
    expect(update).not.toHaveBeenCalled();
  });

  it("does not return success after a failed edit", async () => {
    getAll.mockResolvedValue({ success: true, data: [record()] });
    update.mockResolvedValue({ success: false, error: { message: "Gravação falhou" } });
    await expect(saveBestFiisMonth("2026-10", tickers, "2026-10")).rejects.toThrow("Gravação falhou");
  });
});
