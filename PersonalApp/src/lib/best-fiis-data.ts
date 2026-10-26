import { getClient } from "@microsoft/power-apps/data";
import { dataSourcesInfo } from "../../.power/schemas/appschemas/dataSourcesInfo";
import { Cr6ca_appsettingsService } from "@/generated/services/Cr6ca_appsettingsService";
import {
  getBestFiisMonths,
  validateBestFiisMonth,
  type BestFiisMonth,
} from "@/lib/best-fiis-helpers";

const client = getClient(dataSourcesInfo);
const PREFIX = "best_fiis_";
const SELECT = ["cr6ca_appsettingid", "cr6ca_setting_key", "cr6ca_setting_value", "statecode"];

function monthlyId(month: string): string {
  // Reserved UUIDv8 namespace: concurrent creates for one month share a primary key.
  return `b35ff115-0000-8000-8000-000000${month.replace("-", "")}`;
}

async function readMonths(months: string[], currentMonth: string): Promise<BestFiisMonth[]> {
  const result = await Cr6ca_appsettingsService.getAll({
    filter: months.map((month) => `cr6ca_setting_key eq '${PREFIX}${month}'`).join(" or "),
    select: SELECT,
  });
  if (!result.success || !Array.isArray(result.data)) {
    throw new Error(result.error?.message ?? "Erro ao carregar as listas de Melhores FIIs.");
  }
  const seen = new Set<string>();
  return result.data.map((record) => {
    const month = record.cr6ca_setting_key?.slice(PREFIX.length);
    if (!month || record.cr6ca_setting_key !== `${PREFIX}${month}` || !months.includes(month)) {
      throw new Error("Competência inválida na lista de Melhores FIIs.");
    }
    if (seen.has(month)) throw new Error(`Lista duplicada de Melhores FIIs em ${month}.`);
    seen.add(month);
    if (record.cr6ca_appsettingid.toLowerCase() !== monthlyId(month) || record.statecode !== 0) {
      throw new Error(`Identidade ou estado inválido da lista de Melhores FIIs em ${month}.`);
    }
    let tickers: unknown;
    try {
      tickers = JSON.parse(record.cr6ca_setting_value ?? "");
    } catch {
      throw new Error(`Lista de Melhores FIIs corrompida em ${month}: JSON inválido.`);
    }
    if (!Array.isArray(tickers) || !tickers.every((ticker): ticker is string => typeof ticker === "string")) {
      throw new Error(`Lista de Melhores FIIs inválida em ${month}.`);
    }
    return validateBestFiisMonth(month, tickers, currentMonth);
  });
}

export async function loadBestFiisMonths(currentMonth: string): Promise<BestFiisMonth[]> {
  return readMonths(getBestFiisMonths(currentMonth), currentMonth);
}

export async function saveBestFiisMonth(
  month: string,
  tickers: readonly string[],
  currentMonth: string,
): Promise<BestFiisMonth | null> {
  if (!getBestFiisMonths(currentMonth).includes(month)) {
    throw new Error(`O mês ${month} está fora da janela permitida.`);
  }
  if (!Array.isArray(tickers) || tickers.length !== 7) {
    throw new Error("Preencha os sete tickers ou deixe todos vazios para remover a seleção do mês.");
  }
  if (!tickers.every((ticker) => typeof ticker === "string")) {
    throw new Error("Cada ticker deve ser um texto válido no formato ABCD11.SA.");
  }

  const emptyCount = tickers.filter((ticker) => ticker.trim() === "").length;
  if (emptyCount > 0 && emptyCount < tickers.length) {
    throw new Error("Preencha os sete tickers ou deixe todos vazios para remover a seleção do mês.");
  }

  if (emptyCount === tickers.length) {
    const existing = await readMonths([month], currentMonth);
    if (existing.length === 0) return null;
    await Cr6ca_appsettingsService.delete(monthlyId(month));
    if ((await readMonths([month], currentMonth)).length > 0) {
      throw new Error("A seleção do mês não foi removida do armazenamento.");
    }
    return null;
  }

  const list = validateBestFiisMonth(month, tickers, currentMonth);
  const existing = await readMonths([month], currentMonth);
  const value = JSON.stringify(list.tickers);
  if (existing.length > 0) {
    const result = await Cr6ca_appsettingsService.update(monthlyId(month), { cr6ca_setting_value: value });
    if (!result.success) throw new Error(result.error?.message ?? "Erro ao atualizar a lista de Melhores FIIs.");
  } else {
    const record = {
      cr6ca_appsettingid: monthlyId(month),
      cr6ca_name: `Melhores FIIs ${month}`,
      cr6ca_setting_key: `${PREFIX}${month}`,
      cr6ca_setting_value: value,
    };
    const result = await client.createRecordAsync<typeof record, typeof record>("cr6ca_appsettings", record);
    if (!result.success) {
      throw new Error(result.error?.message ?? "Erro ao salvar a lista. Recarregue para conferir se este mês já foi cadastrado.");
    }
  }
  return list;
}
