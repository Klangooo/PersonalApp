import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@microsoft/power-apps/data", () => ({
  getClient: () => ({
    updateRecordAsync: vi.fn().mockResolvedValue({ success: true }),
  }),
}));

vi.mock("../generated/services/Cr6ca_positionsService", () => ({
  Cr6ca_positionsService: {
    update: vi.fn().mockResolvedValue({ success: true }),
  },
}));

vi.mock("../generated/services/Cr6ca_rf_contributionsService", () => ({
  Cr6ca_rf_contributionsService: {
    update: vi.fn().mockResolvedValue({ success: true }),
  },
}));

vi.mock("../generated/services/Cr6ca_assetsService", () => ({
  Cr6ca_assetsService: {
    update: vi.fn().mockResolvedValue({ success: true }),
  },
}));

import {
  fetchMarketQuotes,
  fetchBcbSgsRates,
} from "../quotes-service";

describe("quotes-service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("fetchMarketQuotes", () => {
    it("retorna objeto vazio para lista vazia de tickers", async () => {
      const res = await fetchMarketQuotes([]);
      expect(res).toEqual({});
    });

    it("faz requisição e formata mapa de cotações corretamente", async () => {
      const mockResponse = {
        results: [
          {
            symbol: "PETR4",
            regularMarketPrice: 48.5,
            regularMarketChange: 0.2,
            regularMarketChangePercent: 0.41,
          },
        ],
      };

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      } as Response);

      const res = await fetchMarketQuotes(["PETR4"]);
      expect(res.PETR4).toBeDefined();
      expect(res.PETR4.regularMarketPrice).toBe(48.5);
      expect(res.PETR4.regularMarketChange).toBe(0.2);
    });

    it("lança erro se a chamada brapi retornar status de erro", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      } as Response);

      await expect(fetchMarketQuotes(["INVALID"])).rejects.toThrow(
        "Falha na consulta brapi.dev (500)",
      );
    });
  });

  describe("fetchBcbSgsRates", () => {
    it("retorna taxas do BCB quando requisição tem sucesso", async () => {
      globalThis.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes("sgs.12")) {
          return Promise.resolve({
            ok: true,
            json: async () => [{ data: "10/09/2026", valor: "0.051660" }],
          } as Response);
        }
        if (url.includes("sgs.11")) {
          return Promise.resolve({
            ok: true,
            json: async () => [{ data: "10/09/2026", valor: "0.051660" }],
          } as Response);
        }
        if (url.includes("sgs.433")) {
          return Promise.resolve({
            ok: true,
            json: async () => [{ data: "01/08/2026", valor: "0.40" }],
          } as Response);
        }
        return Promise.reject(new Error("Unknown URL"));
      });

      const rates = await fetchBcbSgsRates();
      expect(rates.cdiDailyRate).toBeCloseTo(0.05166);
      expect(rates.selicDailyRate).toBeCloseTo(0.05166);
      expect(rates.ipcaMonthlyRate).toBeCloseTo(0.4);
    });
  });
});
