import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import type { Cr6ca_rf_contributions } from "@/generated/models/Cr6ca_rf_contributionsModel";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { Cr6ca_rf_contributionsService } from "@/generated/services/Cr6ca_rf_contributionsService";
import {
  AssetType,
  RfIndexer,
  calcUpdatedRfValue,
} from "@/lib/portfolio-helpers";

export interface RefreshResult {
  success: boolean;
  updatedPositionsCount: number;
  updatedContributionsCount: number;
  errors: string[];
}

export interface BrapiQuoteResult {
  symbol: string;
  regularMarketPrice?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
}

/**
 * Fetch market prices for a list of tickers from brapi.dev API
 */
export async function fetchMarketQuotes(
  tickers: string[],
): Promise<Record<string, BrapiQuoteResult>> {
  if (tickers.length === 0) return {};

  const cleanTickers = Array.from(
    new Set(tickers.map((t) => t.trim().toUpperCase()).filter(Boolean)),
  );
  if (cleanTickers.length === 0) return {};

  const url = `https://brapi.dev/api/quote/${cleanTickers.join(",")}`;
  const response = await fetch(url, { headers: { Accept: "application/json" } });

  if (!response.ok) {
    throw new Error(`Falha na consulta brapi.dev (${response.status})`);
  }

  const data = await response.json();
  const resultsMap: Record<string, BrapiQuoteResult> = {};

  if (Array.isArray(data.results)) {
    for (const item of data.results) {
      if (item && item.symbol) {
        resultsMap[item.symbol.toUpperCase()] = {
          symbol: item.symbol.toUpperCase(),
          regularMarketPrice:
            typeof item.regularMarketPrice === "number"
              ? item.regularMarketPrice
              : undefined,
          regularMarketChange:
            typeof item.regularMarketChange === "number"
              ? item.regularMarketChange
              : undefined,
          regularMarketChangePercent:
            typeof item.regularMarketChangePercent === "number"
              ? item.regularMarketChangePercent
              : undefined,
        };
      }
    }
  }

  return resultsMap;
}

/**
 * Fetch latest rates from Banco Central SGS API (CDI, SELIC, IPCA)
 */
export async function fetchBcbSgsRates(): Promise<{
  cdiDailyRate: number;
  selicDailyRate: number;
  ipcaMonthlyRate: number;
}> {
  let cdiDailyRate = 0.05166;
  let selicDailyRate = 0.05166;
  let ipcaMonthlyRate = 0.35;

  try {
    const [cdiRes, selicRes, ipcaRes] = await Promise.allSettled([
      fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados/ultimos/1?formato=json"),
      fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.11/dados/ultimos/1?formato=json"),
      fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/1?formato=json"),
    ]);

    if (cdiRes.status === "fulfilled" && cdiRes.value.ok) {
      const cdiData = await cdiRes.value.json();
      if (Array.isArray(cdiData) && cdiData[0]?.valor) {
        const val = parseFloat(cdiData[0].valor);
        if (!isNaN(val) && val > 0) cdiDailyRate = val;
      }
    }

    if (selicRes.status === "fulfilled" && selicRes.value.ok) {
      const selicData = await selicRes.value.json();
      if (Array.isArray(selicData) && selicData[0]?.valor) {
        const val = parseFloat(selicData[0].valor);
        if (!isNaN(val) && val > 0) selicDailyRate = val;
      }
    }

    if (ipcaRes.status === "fulfilled" && ipcaRes.value.ok) {
      const ipcaData = await ipcaRes.value.json();
      if (Array.isArray(ipcaData) && ipcaData[0]?.valor) {
        const val = parseFloat(ipcaData[0].valor);
        if (!isNaN(val)) ipcaMonthlyRate = val;
      }
    }
  } catch (err) {
    console.warn("Erro ao buscar taxas do BCB SGS, usando taxas padrão:", err);
  }

  return { cdiDailyRate, selicDailyRate, ipcaMonthlyRate };
}

/**
 * End-to-end refresh function called on-demand from PortfolioPage
 */
export async function refreshQuotesAndYields(
  assets: Cr6ca_assets[],
  positions: Cr6ca_positions[],
  rfContributions: Cr6ca_rf_contributions[],
): Promise<RefreshResult> {
  const errors: string[] = [];
  let updatedPositionsCount = 0;
  let updatedContributionsCount = 0;

  // 1. Refresh Stock/FII/Crypto quotes
  const quoteAssets = assets.filter((a) => {
    const type = (a.cr6ca_type as unknown as number) ?? -1;
    return (
      (type === AssetType.Acao ||
        type === AssetType.FII ||
        type === AssetType.Cripto) &&
      Boolean(a.cr6ca_ticker)
    );
  });

  const tickers = quoteAssets
    .map((a) => a.cr6ca_ticker ?? "")
    .filter(Boolean);

  if (tickers.length > 0) {
    try {
      const quotesMap = await fetchMarketQuotes(tickers);

      for (const asset of quoteAssets) {
        const ticker = (asset.cr6ca_ticker ?? "").trim().toUpperCase();
        const quote = quotesMap[ticker];
        const position = positions.find(
          (p) => p._cr6ca_asset_value === asset.cr6ca_assetid,
        );

        if (quote && typeof quote.regularMarketPrice === "number" && position) {
          await Cr6ca_positionsService.update(position.cr6ca_positionid, {
            cr6ca_current_price: quote.regularMarketPrice as unknown as number,
            cr6ca_daily_change: (quote.regularMarketChange ?? 0) as unknown as number,
            cr6ca_daily_change_pct: (quote.regularMarketChangePercent ?? 0) as unknown as number,
          });
          updatedPositionsCount++;

          if (asset.cr6ca_price_fetch_error) {
            await Cr6ca_assetsService.update(asset.cr6ca_assetid, {
              cr6ca_price_fetch_error: false as unknown as boolean,
            });
          }
        } else if (!quote && asset.cr6ca_assetid) {
          errors.push(`Cotação não encontrada para o ticker: ${ticker}`);
          await Cr6ca_assetsService.update(asset.cr6ca_assetid, {
            cr6ca_price_fetch_error: true as unknown as boolean,
          });
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao atualizar cotações";
      errors.push(msg);
    }
  }

  // 2. Refresh Renda Fixa yields
  const rfAssets = assets.filter(
    (a) => (a.cr6ca_type as unknown as number) === AssetType.RendaFixa,
  );

  if (rfAssets.length > 0 && rfContributions.length > 0) {
    try {
      const bcbRates = await fetchBcbSgsRates();

      for (const contrib of rfContributions) {
        const parentAsset = rfAssets.find(
          (a) => a.cr6ca_assetid === contrib._cr6ca_asset_value,
        );
        if (!parentAsset) continue;

        const indexer =
          (parentAsset.cr6ca_rf_indexer as unknown as number) ?? RfIndexer.CDI;
        const rate = (parentAsset.cr6ca_rf_rate as unknown as number) ?? 100;

        const updatedValue = calcUpdatedRfValue({
          principal: contrib.cr6ca_principal ?? 0,
          contributionDate: contrib.cr6ca_contribution_date,
          indexer,
          rate,
          cdiDailyRate: bcbRates.cdiDailyRate,
          selicDailyRate: bcbRates.selicDailyRate,
          ipcaMonthlyRate: bcbRates.ipcaMonthlyRate,
        });

        await Cr6ca_rf_contributionsService.update(
          contrib.cr6ca_rf_contributionid,
          {
            cr6ca_current_value: updatedValue as unknown as number,
            cr6ca_last_calc_date: new Date().toISOString(),
          },
        );
        updatedContributionsCount++;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao atualizar renda fixa";
      errors.push(msg);
    }
  }

  return {
    success: errors.length === 0,
    updatedPositionsCount,
    updatedContributionsCount,
    errors,
  };
}
