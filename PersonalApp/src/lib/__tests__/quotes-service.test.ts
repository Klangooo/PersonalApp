import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@microsoft/power-apps/data", () => ({
  getClient: () => ({
    updateRecordAsync: vi.fn().mockResolvedValue({ success: true }),
  }),
}));

vi.mock("../../generated/services/Cr6ca_positionsService", () => ({
  Cr6ca_positionsService: {
    update: vi.fn().mockResolvedValue({ success: true }),
  },
}));

vi.mock("../../generated/services/Cr6ca_assetsService", () => ({
  Cr6ca_assetsService: {
    get: vi.fn(),
    update: vi.fn().mockResolvedValue({ success: true }),
  },
}));

vi.mock("../../generated/services/Cr6ca_rf_contributionsService", () => ({
  Cr6ca_rf_contributionsService: {
    create: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../../generated/services/FinControl_Atualizarcota__esviabot_oService", () => ({
  FinControl_Atualizarcota__esviabot_oService: {
    Run: vi.fn(),
  },
}));

import {
  calculateRfBalanceToDate,
  calculateRfValueForPeriod,
  fetchMarketQuotes,
  refreshQuotesAndYields,
} from "../quotes-service";
import type { Cr6ca_assets } from "../../generated/models/Cr6ca_assetsModel";
import { Cr6ca_assetsService } from "../../generated/services/Cr6ca_assetsService";
import { Cr6ca_positionsService } from "../../generated/services/Cr6ca_positionsService";
import { Cr6ca_rf_contributionsService } from "../../generated/services/Cr6ca_rf_contributionsService";
import { FinControl_Atualizarcota__esviabot_oService } from "../../generated/services/FinControl_Atualizarcota__esviabot_oService";
import { addRfContribution } from "../portfolio-operations";
import { AssetType, RfIndexer } from "../portfolio-helpers";

describe("quotes-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(FinControl_Atualizarcota__esviabot_oService.Run).mockResolvedValue({
      success: true,
      data: { quotes: [] },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  describe("respostas SGS sem observações", () => {
    const asset: Cr6ca_assets = {
      cr6ca_assetid: "caixinha",
      ownerid: "owner",
      statecode: 0,
      cr6ca_rf_indexer: 200,
      cr6ca_rf_rate: 100,
    };
    const noObservations = {
      erro: {
        statusCode: 404,
        detail: "br.gov.bcb.pec.sgs.comum.excecoes.SGSNegocioException: Value(s) not found",
      },
    };

    beforeEach(() => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: async () => noObservations,
      }));
    });

    it.each([200, 201] as const)(
      "explica a falta de publicação em dia útil para o indexador %s",
      async (indexer) => {
        await expect(calculateRfValueForPeriod(
          { ...asset, cr6ca_rf_indexer: indexer },
          100,
          "2026-10-22",
          "2026-10-23",
        )).rejects.toThrow(
          "Não foram encontradas taxas diárias no BCB para o período de 2026-10-22 até antes de 2026-10-23. Aguarde a publicação",
        );
        expect(Cr6ca_assetsService.update).not.toHaveBeenCalled();
      },
    );

    it("preserva o principal em um fim de semana sem observações", async () => {
      await expect(calculateRfValueForPeriod(
        asset, 100, "2026-10-17", "2026-10-19",
      )).resolves.toBe(100);
    });

    it("preserva o adicional contratado de IPCA sem inventar um índice mensal", async () => {
      await expect(calculateRfValueForPeriod(
        { ...asset, cr6ca_rf_indexer: 202, cr6ca_rf_rate: 10 },
        100, "2026-10-22", "2026-10-23",
      )).resolves.toBe(Number((100 * Math.pow(1.1, 1 / 365)).toFixed(2)));
    });

    it("não consulta a série para um aporte do mesmo dia", async () => {
      await expect(calculateRfValueForPeriod(
        asset, 100, "2026-10-23", "2026-10-23",
      )).resolves.toBe(100);
      expect(fetch).not.toHaveBeenCalled();
    });

    it.each([
      { erro: { statusCode: 500, detail: "Internal server error" } },
      { erro: { statusCode: 404, detail: "Unknown series" } },
      { unexpected: true },
    ])("não trata outras falhas como ausência de observações: %j", async (body) => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => body,
      } as Response);

      await expect(calculateRfValueForPeriod(
        asset, 100, "2026-10-17", "2026-10-19",
      )).rejects.toThrow("Resposta inválida da série SGS 12");
    });

    it("mantém o cálculo com a taxa diária efetivamente publicada", async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => [{ data: "22/10/2026", valor: "0.050788" }],
      } as Response);

      await expect(calculateRfValueForPeriod(
        asset, 100, "2026-10-22", "2026-10-23",
      )).resolves.toBe(100.05);
    });

    it.each([200, 201] as const)(
      "usa a última taxa anterior na falta da publicação para o indexador %s",
      async (indexer) => {
        vi.mocked(fetch).mockResolvedValue({
          ok: true,
          json: async () => [{ data: "21/10/2026", valor: "0.1" }],
        } as Response);

        await expect(calculateRfValueForPeriod(
          { ...asset, cr6ca_rf_indexer: indexer },
          1000, "2026-10-22", "2026-10-23",
          { usePreviousDailyRate: true },
        )).resolves.toBe(1001);
        expect(fetch).toHaveBeenCalledWith(expect.stringContaining(
          "dataInicial=08%2F10%2F2026&dataFinal=22%2F10%2F2026",
        ));
      },
    );

    it("prefere a taxa publicada e aplica a anterior somente ao final ainda não publicado", async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => [
          { data: "20/10/2026", valor: "0.1" },
          { data: "21/10/2026", valor: "0.2" },
        ],
      } as Response);

      await expect(calculateRfValueForPeriod(
        { ...asset, cr6ca_rf_rate: 120 },
        1000, "2026-10-20", "2026-10-23",
        { usePreviousDailyRate: true },
      )).resolves.toBe(Number((1000 * 1.0012 * 1.0024 ** 2).toFixed(2)));
    });

    it("não remunera fins de semana ao estender a última taxa", async () => {
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => [{ data: "16/10/2026", valor: "0.1" }],
      } as Response);

      await expect(calculateRfValueForPeriod(
        asset, 1000, "2026-10-16", "2026-10-20",
        { usePreviousDailyRate: true },
      )).resolves.toBe(1002);
    });

    it("continua bloqueando se nenhuma taxa anterior estiver disponível", async () => {
      await expect(calculateRfValueForPeriod(
        asset, 1000, "2026-10-22", "2026-10-23",
        { usePreviousDailyRate: true },
      )).rejects.toThrow("Não foram encontradas taxas diárias");
    });

    it("não oculta erros HTTP usando a taxa anterior", async () => {
      vi.mocked(fetch).mockResolvedValue({ ok: false, status: 503 } as Response);

      await expect(calculateRfValueForPeriod(
        asset, 1000, "2026-10-22", "2026-10-23",
        { usePreviousDailyRate: true },
      )).rejects.toThrow("Falha na consulta da série SGS 12 (503)");
    });

    it("conclui o aporte atualizando saldo e entrada com a última taxa publicada", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-10-23T00:47:00-03:00"));
      vi.mocked(fetch).mockResolvedValue({
        ok: true,
        json: async () => [{ data: "21/10/2026", valor: "0.1" }],
      } as Response);
      vi.mocked(Cr6ca_assetsService.get).mockResolvedValue({
        success: true,
        data: {
          ...asset,
          cr6ca_type: 100000002,
          cr6ca_rf_balance: 1000,
          cr6ca_rf_balance_date: "2026-10-22",
          cr6ca_rf_remaining_cost: 1000,
        },
      });
      vi.mocked(Cr6ca_rf_contributionsService.create).mockResolvedValue({
        success: true,
        data: {
          cr6ca_rf_contributionid: "contribution",
          ownerid: "owner",
          cr6ca_name: "Aporte",
          statecode: 0,
        },
      });

      await addRfContribution("caixinha", 500, "2026-10-22");

      expect(Cr6ca_rf_contributionsService.create).toHaveBeenCalledTimes(1);
      expect(Cr6ca_assetsService.update).toHaveBeenCalledWith("caixinha", {
        cr6ca_rf_balance: 1501.5,
        cr6ca_rf_remaining_cost: 1500,
        cr6ca_rf_balance_date: "2026-10-23",
      });
      expect(Cr6ca_rf_contributionsService.delete).not.toHaveBeenCalled();

      await expect(calculateRfBalanceToDate({
        ...asset,
        cr6ca_rf_balance: 1501.5,
        cr6ca_rf_balance_date: "2026-10-23",
      }, "2026-10-23", { usePreviousDailyRate: true })).resolves.toEqual({
        balance: 1501.5,
        balanceDate: "2026-10-23",
      });
    });
  });

  describe("fetchMarketQuotes", () => {
    it("retorna objeto vazio para lista vazia de tickers", async () => {
      const res = await fetchMarketQuotes([]);
      expect(res).toEqual({});
    });

    it("chama o Flow e formata cotações já convertidas para BRL", async () => {
      vi.mocked(FinControl_Atualizarcota__esviabot_oService.Run).mockResolvedValue({
        success: true,
        data: {
          quotes: [
            {
              symbol: "PETR4",
              regularMarketPrice: 48.5,
              regularMarketChange: 0.2,
              regularMarketChangePercent: 0.41,
            },
            {
              symbol: "ABBN.SW",
              regularMarketPrice: 421.25,
              regularMarketChange: 3.73,
              regularMarketChangePercent: 0.89,
            },
          ],
        },
      });

      const res = await fetchMarketQuotes(["petr4", "ABBN.SW", "PETR4"]);

      expect(FinControl_Atualizarcota__esviabot_oService.Run).toHaveBeenCalledWith({
        tickers: "PETR4,ABBN.SW",
      });
      expect(res.PETR4.regularMarketPrice).toBe(48.5);
      expect(res["ABBN.SW"].regularMarketPrice).toBe(421.25);
      expect(res["ABBN.SW"].regularMarketChange).toBe(3.73);
    });

    it("divide as chamadas em lotes de até 25 tickers", async () => {
      const tickers = Array.from({ length: 26 }, (_, index) => `TICKER${index}`);

      await fetchMarketQuotes(tickers);

      expect(FinControl_Atualizarcota__esviabot_oService.Run).toHaveBeenCalledTimes(2);
      expect(FinControl_Atualizarcota__esviabot_oService.Run).toHaveBeenNthCalledWith(
        1,
        { tickers: tickers.slice(0, 25).join(",") },
      );
      expect(FinControl_Atualizarcota__esviabot_oService.Run).toHaveBeenNthCalledWith(
        2,
        { tickers: "TICKER25" },
      );
    });

    it("propaga falhas do Flow", async () => {
      vi.mocked(FinControl_Atualizarcota__esviabot_oService.Run).mockResolvedValue({
        success: false,
        data: {},
        error: new Error("Flow indisponível"),
      });

      await expect(fetchMarketQuotes(["PETR4"])).rejects.toThrow(
        "Flow indisponível",
      );
    });
  });

  describe("refreshQuotesAndYields", () => {
    it("grava valores BRL devolvidos pelo Flow para todas as posições do ativo", async () => {
      vi.mocked(FinControl_Atualizarcota__esviabot_oService.Run).mockResolvedValue({
        success: true,
        data: {
          quotes: [
            {
              symbol: "PETR4",
              regularMarketPrice: 42,
              regularMarketChange: 0.4,
              regularMarketChangePercent: 0.96,
            },
            {
              symbol: "ABBN.SW",
              regularMarketPrice: 421.25,
              regularMarketChange: 3.73,
              regularMarketChangePercent: 0.89,
            },
          ],
        },
      });

      const result = await refreshQuotesAndYields(
        [
          { cr6ca_assetid: "asset-petr", cr6ca_ticker: "PETR4", cr6ca_type: AssetType.Acao as never },
          { cr6ca_assetid: "asset-abb", cr6ca_ticker: "ABBN.SW", cr6ca_type: AssetType.Acao as never },
        ] as never,
        [
          { cr6ca_positionid: "position-petr", _cr6ca_asset_value: "asset-petr" },
          { cr6ca_positionid: "position-abb-1", _cr6ca_asset_value: "asset-abb" },
          { cr6ca_positionid: "position-abb-2", _cr6ca_asset_value: "asset-abb" },
        ] as never,
      );

      expect(result.updatedPositionsCount).toBe(3);
      expect(result.success).toBe(true);
      expect(FinControl_Atualizarcota__esviabot_oService.Run).toHaveBeenCalledWith({
        tickers: "PETR4,ABBN.SW",
      });
      expect(Cr6ca_positionsService.update).toHaveBeenCalledTimes(3);
      expect(Cr6ca_positionsService.update).toHaveBeenCalledWith(
        "position-petr",
        expect.objectContaining({ cr6ca_current_price: 42 }),
      );
      expect(Cr6ca_positionsService.update).toHaveBeenCalledWith(
        "position-abb-1",
        expect.objectContaining({
          cr6ca_current_price: 421.25,
          cr6ca_daily_change: 3.73,
        }),
      );
      expect(Cr6ca_positionsService.update).toHaveBeenCalledWith(
        "position-abb-2",
        expect.objectContaining({ cr6ca_current_price: 421.25 }),
      );
    });

    it("marca como indisponível um ticker que o Flow não retornou", async () => {
      vi.mocked(FinControl_Atualizarcota__esviabot_oService.Run).mockResolvedValue({
        success: true,
        data: { quotes: [] },
      });

      const result = await refreshQuotesAndYields(
        [{
          cr6ca_assetid: "asset-missing",
          cr6ca_ticker: "MISSING",
          cr6ca_type: AssetType.Acao as never,
        }] as never,
        [{
          cr6ca_positionid: "position-missing",
          _cr6ca_asset_value: "asset-missing",
        }] as never,
      );

      expect(result.success).toBe(false);
      expect(result.errors).toContain("Cotação não encontrada para o ticker: MISSING");
      expect(Cr6ca_assetsService.update).toHaveBeenCalledWith(
        "asset-missing",
        { cr6ca_price_fetch_error: true },
      );
      expect(Cr6ca_positionsService.update).not.toHaveBeenCalled();
    });

    it("reports missing daily rates without writing a fabricated balance", async () => {
      const todayParts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date());
      const today = `${todayParts.find((part) => part.type === "year")?.value}-${todayParts.find((part) => part.type === "month")?.value}-${todayParts.find((part) => part.type === "day")?.value}`;
      const balanceDateValue = new Date(`${today}T00:00:00Z`);
      balanceDateValue.setUTCDate(balanceDateValue.getUTCDate() - 3);
      const balanceDate = balanceDateValue.toISOString().slice(0, 10);

      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [],
      } as Response));

      const result = await refreshQuotesAndYields(
        [{
          cr6ca_assetid: "asset-1",
          cr6ca_name: "RF",
          cr6ca_type: AssetType.RendaFixa as never,
          cr6ca_rf_balance: 100,
          cr6ca_rf_balance_date: balanceDate,
          cr6ca_rf_remaining_cost: 100,
          cr6ca_rf_indexer: RfIndexer.CDI as never,
          cr6ca_rf_rate: 100,
        } as never],
        [],
      );

      expect(result.success).toBe(false);
      expect(result.updatedRfAssetsCount).toBe(0);
      expect(result.errors[0]).toContain("Não foram encontradas taxas diárias");
      expect(Cr6ca_assetsService.update).not.toHaveBeenCalled();
    });
  });
});
