import type {
  Cr6ca_assets,
  Cr6ca_assetsBase,
} from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { FinControl_Atualizarcota__esviabot_oService } from "@/generated/services/FinControl_Atualizarcota__esviabot_oService";
import {
  AssetType,
  RfIndexer,
  calcRfGrowthFactor,
  getSaoPauloDateKey,
} from "@/lib/portfolio-helpers";

export interface RefreshResult {
  success: boolean;
  updatedPositionsCount: number;
  updatedRfAssetsCount: number;
  errors: string[];
}

export interface MarketQuoteResult {
  symbol: string;
  regularMarketPrice?: number;
  regularMarketChange?: number;
  regularMarketChangePercent?: number;
}

const QUOTE_BATCH_SIZE = 25;

interface BcbSgsObservation {
  date: string;
  rate: number;
}

type BcbSgsSeries = 11 | 12 | 433;

interface RfCalculationOptions {
  usePreviousDailyRate?: boolean;
}

function toIsoDate(value: string): string {
  const date = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Data inválida: ${value}`);
  }

  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error(`Data inválida: ${value}`);
  }
  return date;
}

function toBcbDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

function nextIsoDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function fromBcbDate(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) throw new Error(`Data inválida retornada pelo BCB: ${value}`);
  return toIsoDate(`${match[3]}-${match[2]}-${match[1]}`);
}

async function fetchBcbSgsObservations(
  series: BcbSgsSeries,
  startDate: string,
  endDateExclusive: string,
): Promise<BcbSgsObservation[]> {
  const lastIncludedDate = new Date(`${endDateExclusive}T00:00:00Z`);
  lastIncludedDate.setUTCDate(lastIncludedDate.getUTCDate() - 1);
  const lastIncludedIsoDate = lastIncludedDate.toISOString().slice(0, 10);
  if (lastIncludedIsoDate < startDate) return [];

  const params = new URLSearchParams({
    formato: "json",
    dataInicial: toBcbDate(startDate),
    dataFinal: toBcbDate(lastIncludedIsoDate),
  });
  const response = await fetch(
    `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${series}/dados?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(`Falha na consulta da série SGS ${series} (${response.status})`);
  }

  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    const error =
      typeof data === "object" && data !== null && "erro" in data
        ? data.erro
        : undefined;
    // SGS returns HTTP 200 with this error object for periods without observations.
    if (
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      error.statusCode === 404 &&
      "detail" in error &&
      typeof error.detail === "string" &&
      error.detail.includes("Value(s) not found")
    ) {
      return [];
    }
    throw new Error(`Resposta inválida da série SGS ${series}`);
  }

  return data.map((item: { data?: unknown; valor?: unknown }) => {
    if (typeof item?.data !== "string" || item.valor === undefined) {
      throw new Error(`Observação inválida na série SGS ${series}`);
    }
    const rate = Number(String(item.valor).replace(",", "."));
    if (!Number.isFinite(rate)) {
      throw new Error(`Taxa inválida na série SGS ${series}`);
    }
    return { date: fromBcbDate(item.data), rate };
  });
}

async function calculateRfGrowthForPeriod(
  asset: Cr6ca_assets,
  startDateValue: string,
  endDateValue: string,
  lastIpcaDate?: string,
  options: RfCalculationOptions = {},
) {
  const startDate = toIsoDate(startDateValue);
  const endDate = toIsoDate(endDateValue);
  if (endDate < startDate) {
    throw new Error("A data final do rendimento não pode ser anterior à data-base.");
  }

  const indexer = asset.cr6ca_rf_indexer as unknown as number;
  if (
    indexer !== RfIndexer.CDI &&
    indexer !== RfIndexer.SELIC &&
    indexer !== RfIndexer.IPCA &&
    indexer !== RfIndexer.TaxaFixa
  ) {
    throw new Error("O indexador de renda fixa não é reconhecido.");
  }

  const rate = indexer === RfIndexer.SELIC ? 100 : asset.cr6ca_rf_rate;
  if (typeof rate !== "number" || !Number.isFinite(rate)) {
    throw new Error("A taxa configurada para o ativo não é válida.");
  }

  const observationStartDate =
    indexer === RfIndexer.IPCA && lastIpcaDate
      ? nextIsoDate(lastIpcaDate)
      : startDate;
  let observations: BcbSgsObservation[] = [];
  if (indexer === RfIndexer.CDI || indexer === RfIndexer.SELIC) {
    let queryStartDate = startDate;
    if (options.usePreviousDailyRate && startDate < endDate) {
      const lookback = new Date(`${startDate}T00:00:00Z`);
      lookback.setUTCDate(lookback.getUTCDate() - 14);
      queryStartDate = lookback.toISOString().slice(0, 10);
    }
    observations = await fetchBcbSgsObservations(
      indexer === RfIndexer.CDI ? 12 : 11,
      queryStartDate,
      endDate,
    );
    if (options.usePreviousDailyRate && startDate < endDate) {
      const latest = observations
        .filter((observation) => observation.date < endDate)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      if (latest) {
        // Only extend the unpublished tail; historical gaps remain unchanged.
        for (
          let date = latest.date < startDate ? startDate : nextIsoDate(latest.date);
          date < endDate;
          date = nextIsoDate(date)
        ) {
          const day = new Date(`${date}T00:00:00Z`).getUTCDay();
          if (day !== 0 && day !== 6) {
            observations.push({ date, rate: latest.rate });
          }
        }
      }
    }
  } else if (indexer === RfIndexer.IPCA) {
    observations = await fetchBcbSgsObservations(
      433,
      observationStartDate,
      endDate,
    );
  }

  return calcRfGrowthFactor({
    indexer,
    rate,
    startDate,
    endDate,
    observations,
    lastIpcaDate,
  });
}

export async function calculateRfValueForPeriod(
  asset: Cr6ca_assets,
  principal: number,
  startDate: string,
  endDate: string = getSaoPauloDateKey(),
  options: RfCalculationOptions = {},
): Promise<number> {
  if (!Number.isFinite(principal) || principal < 0) {
    throw new Error("O principal de renda fixa não é válido.");
  }
  const growth = await calculateRfGrowthForPeriod(
    asset,
    startDate,
    endDate,
    undefined,
    options,
  );
  return Number((principal * growth.factor).toFixed(2));
}

export async function calculateRfBalanceToDate(
  asset: Cr6ca_assets,
  targetDate: string = getSaoPauloDateKey(),
  options: RfCalculationOptions = {},
): Promise<{ balance: number; balanceDate: string; rateReference?: string }> {
  const balance = asset.cr6ca_rf_balance;
  if (typeof balance !== "number" || !Number.isFinite(balance) || balance < 0) {
    throw new Error("O saldo consolidado de renda fixa não é válido.");
  }

  if (!asset.cr6ca_rf_balance_date) {
    throw new Error("O ativo não possui uma data-base de saldo.");
  }
  const balanceDate = toIsoDate(asset.cr6ca_rf_balance_date);
  const endDate = toIsoDate(targetDate);
  if (balanceDate > endDate) {
    throw new Error("A data-base do saldo não pode ser posterior à data de cálculo.");
  }

  let lastIpcaDate: string | undefined;
  if (
    (asset.cr6ca_rf_indexer as unknown as number) === RfIndexer.IPCA &&
    asset.cr6ca_rf_rate_reference
  ) {
    lastIpcaDate = toIsoDate(asset.cr6ca_rf_rate_reference);
    if (lastIpcaDate > endDate) {
      throw new Error("A referência de IPCA não pode estar no futuro.");
    }
  }

  if (balance === 0) {
    return {
      balance,
      balanceDate: endDate,
      ...(lastIpcaDate ? { rateReference: lastIpcaDate } : {}),
    };
  }

  const growth = await calculateRfGrowthForPeriod(
    asset,
    balanceDate,
    endDate,
    lastIpcaDate,
    options,
  );
  const rateReference =
    (asset.cr6ca_rf_indexer as unknown as number) === RfIndexer.IPCA
      ? growth.lastIpcaDate
      : undefined;
  return {
    balance: Number((balance * growth.factor).toFixed(2)),
    balanceDate: endDate,
    ...(rateReference ? { rateReference } : {}),
  };
}

export async function updateRfAssetToDate(
  asset: Cr6ca_assets,
  targetDate: string = getSaoPauloDateKey(),
): Promise<boolean> {
  const calculated = await calculateRfBalanceToDate(asset, targetDate);
  if (asset.cr6ca_rf_balance === 0) return false;

  const changedFields: Partial<
    Omit<Cr6ca_assetsBase, "cr6ca_assetid">
  > = {
    cr6ca_rf_balance: calculated.balance,
    cr6ca_rf_balance_date: calculated.balanceDate,
  };
  if (
    (asset.cr6ca_rf_indexer as unknown as number) === RfIndexer.IPCA &&
    calculated.rateReference
  ) {
    changedFields.cr6ca_rf_rate_reference = calculated.rateReference;
  }

  const result = await Cr6ca_assetsService.update(
    asset.cr6ca_assetid,
    changedFields,
  );
  if (!result.success) {
    throw new Error("O Dataverse não confirmou a atualização do ativo.");
  }
  return true;
}

export async function fetchMarketQuotes(
  tickers: string[],
): Promise<Record<string, MarketQuoteResult>> {
  if (tickers.length === 0) return {};

  const cleanTickers = Array.from(
    new Set(tickers.map((t) => t.trim().toUpperCase()).filter(Boolean)),
  );
  if (cleanTickers.length === 0) return {};

  const resultsMap: Record<string, MarketQuoteResult> = {};

  for (let index = 0; index < cleanTickers.length; index += QUOTE_BATCH_SIZE) {
    const batch = cleanTickers.slice(index, index + QUOTE_BATCH_SIZE);
    const result = await FinControl_Atualizarcota__esviabot_oService.Run({
      tickers: batch.join(","),
    });

    if (!result.success) {
      throw new Error(
        result.error?.message ?? "Falha ao executar o Flow de atualização de cotações.",
      );
    }

    if (!Array.isArray(result.data?.quotes)) {
      throw new Error("O Flow de atualização de cotações retornou uma resposta inválida.");
    }

    for (const quote of result.data.quotes) {
      const symbol = quote.symbol?.trim().toUpperCase();
      if (
        !symbol ||
        typeof quote.regularMarketPrice !== "number" ||
        !Number.isFinite(quote.regularMarketPrice)
      ) {
        continue;
      }

      resultsMap[symbol] = {
        symbol,
        regularMarketPrice: quote.regularMarketPrice,
        regularMarketChange: quote.regularMarketChange,
        regularMarketChangePercent: quote.regularMarketChangePercent,
      };
    }
  }

  return resultsMap;
}

/**
 * End-to-end refresh function called on-demand from PortfolioPage
 */
export async function refreshQuotesAndYields(
  assets: Cr6ca_assets[],
  positions: Cr6ca_positions[],
): Promise<RefreshResult> {
  const errors: string[] = [];
  let updatedPositionsCount = 0;
  let updatedRfAssetsCount = 0;

  // 1. Refresh Stock/FII quotes
  const quoteAssets = assets.filter((a) => {
    const type = (a.cr6ca_type as unknown as number) ?? -1;
    return (
      (type === AssetType.Acao || type === AssetType.FII) &&
      Boolean(a.cr6ca_ticker)
    );
  });

  const tickers = quoteAssets
    .map((a) => a.cr6ca_ticker ?? "")
    .filter(Boolean);

  if (tickers.length > 0) {
    const quotesMap: Record<string, MarketQuoteResult> = {};
    for (let index = 0; index < tickers.length; index += QUOTE_BATCH_SIZE) {
      const batch = tickers.slice(index, index + QUOTE_BATCH_SIZE);
      try {
        Object.assign(quotesMap, await fetchMarketQuotes(batch));
      } catch (error) {
        const detail =
          error instanceof Error
            ? error.message
            : "Erro ao executar o Flow de atualização de cotações.";
        for (const ticker of batch) {
          errors.push(`Ticker ${ticker.trim().toUpperCase()}: ${detail}`);
        }
      }
    }

    for (const asset of quoteAssets) {
      const ticker = (asset.cr6ca_ticker ?? "").trim().toUpperCase();
      const quote = quotesMap[ticker];
      const assetPositions = positions.filter(
        (position) => position._cr6ca_asset_value === asset.cr6ca_assetid,
      );

      if (quote && assetPositions.length > 0) {
        for (const position of assetPositions) {
          await Cr6ca_positionsService.update(position.cr6ca_positionid, {
            cr6ca_current_price: quote.regularMarketPrice as unknown as number,
            cr6ca_daily_change: (quote.regularMarketChange ?? 0) as unknown as number,
            cr6ca_daily_change_pct: (quote.regularMarketChangePercent ?? 0) as unknown as number,
          });
          updatedPositionsCount++;
        }

        if (asset.cr6ca_price_fetch_error) {
          await Cr6ca_assetsService.update(asset.cr6ca_assetid, {
            cr6ca_price_fetch_error: false as unknown as boolean,
          });
        }
      } else if (!quote && asset.cr6ca_assetid) {
        if (!errors.some((message) => message.startsWith(`Ticker ${ticker}:`))) {
          errors.push(`Cotação não encontrada para o ticker: ${ticker}`);
        }
        await Cr6ca_assetsService.update(asset.cr6ca_assetid, {
          cr6ca_price_fetch_error: true as unknown as boolean,
        });
      }
    }
  }

  // 2. Refresh consolidated Renda Fixa balances
  const rfAssets = assets.filter(
    (a) => (a.cr6ca_type as unknown as number) === AssetType.RendaFixa,
  );

  for (const asset of rfAssets) {
    try {
      if (await updateRfAssetToDate(asset)) {
        updatedRfAssetsCount++;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao atualizar renda fixa";
      errors.push(`Ativo ${asset.cr6ca_name || asset.cr6ca_assetid}: ${message}`);
    }
  }

  return {
    success: errors.length === 0,
    updatedPositionsCount,
    updatedRfAssetsCount,
    errors,
  };
}
