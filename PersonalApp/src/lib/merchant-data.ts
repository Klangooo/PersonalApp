import { getClient } from "@microsoft/power-apps/data";
import { dataSourcesInfo } from "../../.power/schemas/appschemas/dataSourcesInfo";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { IGetAllOptions } from "@/generated/models/CommonModels";
import { Cr6ca_categoriesService } from "@/generated/services/Cr6ca_categoriesService";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { Cr6ca_merchantsService } from "@/generated/services/Cr6ca_merchantsService";
import {
  identifyMerchant, normalizeMerchantName, normalizeMerchantPrefix, resolveMerchantCategory,
  type MerchantRule, type HistoryExpense, type CategoryResolution,
} from "./merchant-categorization";

const client = getClient(dataSourcesInfo);
const typeCodes = { exact: 100000000, prefix: 100000001 } as const;
interface Page<T> { success: boolean; data: T[]; skipToken?: string; error?: { message?: string } }

async function allPages<T>(
  read: (options: IGetAllOptions) => Promise<Page<T>>,
  options: IGetAllOptions,
): Promise<T[]> {
  const rows: T[] = [];
  const tokens = new Set<string>();
  let skipToken: string | undefined;
  do {
    const result = await read({ ...options, maxPageSize: 5000, skipToken });
    if (!result.success || !Array.isArray(result.data)) throw new Error(result.error?.message ?? "Resposta inválida ao carregar estabelecimentos e categorias.");
    rows.push(...result.data);
    skipToken = result.skipToken;
    if (skipToken) {
      if (tokens.has(skipToken)) throw new Error("Falha de paginação: token repetido. Tente novamente.");
      tokens.add(skipToken);
    }
  } while (skipToken);
  return rows;
}

export interface MerchantSnapshot { rules: MerchantRule[]; categories: Cr6ca_categories[] }

export async function loadActiveExpenseCategories(): Promise<Cr6ca_categories[]> {
  const categories = await allPages((options) => Cr6ca_categoriesService.getAll(options), {
    filter: "statecode eq 0 and cr6ca_type eq 100000000",
    select: ["cr6ca_categoryid", "cr6ca_name", "cr6ca_type", "cr6ca_color", "cr6ca_icon", "statecode"],
    orderBy: ["cr6ca_categoryid asc"],
  });
  if (categories.some(category => !category.cr6ca_categoryid || !category.cr6ca_name)) throw new Error("Categoria inválida na resposta do serviço.");
  return categories;
}

export async function loadMerchantSnapshot(): Promise<MerchantSnapshot> {
  const [records, categories] = await Promise.all([
    allPages((options) => Cr6ca_merchantsService.getAll(options), {
      filter: "statecode eq 0",
      select: ["cr6ca_merchantid", "cr6ca_name", "cr6ca_normalized_name", "cr6ca_match_type", "_cr6ca_default_category_value"],
      orderBy: ["cr6ca_merchantid asc"],
    }),
    loadActiveExpenseCategories(),
  ]);
  const seen = new Set<string>();
  const rules = records.map((record): MerchantRule => {
    const matchType = record.cr6ca_match_type === typeCodes.exact ? "exact" : record.cr6ca_match_type === typeCodes.prefix ? "prefix" : null;
    if (!matchType || !record.cr6ca_merchantid || typeof record.cr6ca_name !== "string") throw new Error("Estabelecimento inválido no dicionário.");
    const normalizedName = matchType === "exact" ? normalizeMerchantName(record.cr6ca_name) : normalizeMerchantPrefix(record.cr6ca_name);
    if (!normalizedName || record.cr6ca_normalized_name !== normalizedName) throw new Error(`Chave inválida para "${record.cr6ca_name}". Corrija o dicionário.`);
    const key = `${matchType}:${normalizedName}`;
    if (seen.has(key)) throw new Error(`Estabelecimento duplicado: ${record.cr6ca_name}.`);
    seen.add(key);
    return { id: record.cr6ca_merchantid, name: record.cr6ca_name, normalizedName, matchType, defaultCategoryId: record._cr6ca_default_category_value ?? null };
  });
  return { rules, categories };
}

async function loadHistory(): Promise<HistoryExpense[]> {
  const records = await allPages((options) => Cr6ca_expensesService.getAll(options), {
    filter: "statecode eq 0",
    select: ["cr6ca_expenseid", "cr6ca_name", "_cr6ca_category_value"],
    orderBy: ["cr6ca_expenseid asc"],
  });
  return records.map(record => {
    if (!record.cr6ca_expenseid) throw new Error("Despesa sem identificador na consulta histórica.");
    return { id: record.cr6ca_expenseid, merchantName: record.cr6ca_name ?? "", categoryId: record._cr6ca_category_value ?? null };
  });
}

export function createMerchantSession() {
  let snapshot: Promise<MerchantSnapshot> | undefined;
  let history: Promise<HistoryExpense[]> | undefined;
  const warnings: string[] = [];
  function getSnapshot() {
    snapshot ??= loadMerchantSnapshot().catch(error => { snapshot = undefined; throw error; });
    return snapshot;
  }
  return {
    warnings,
    async search(name: string): Promise<CategoryResolution> {
      if (!name.trim() || !normalizeMerchantName(name)) throw new Error("Preencha um estabelecimento válido antes de buscar.");
      const { rules, categories } = await getSnapshot();
      const validIds = new Set(categories.map(category => category.cr6ca_categoryid));
      const identity = identifyMerchant(name, rules);
      const rule = rules.find(candidate => candidate.id === identity.ruleId);
      if (rule?.defaultCategoryId && !validIds.has(rule.defaultCategoryId)) {
        const warning = `A categoria padrão de "${rule.name}" não está disponível. Corrija em Configurações.`;
        if (!warnings.includes(warning)) warnings.push(warning);
      }
      if (rule?.defaultCategoryId && validIds.has(rule.defaultCategoryId)) {
        return { status: "resolved", identity, categoryId: rule.defaultCategoryId, source: "default" };
      }
      history ??= loadHistory().catch(error => { history = undefined; throw error; });
      return resolveMerchantCategory(name, rules, await history, validIds);
    },
    async refresh() {
      snapshot = undefined;
      history = undefined;
      warnings.length = 0;
      await getSnapshot();
    },
  };
}

export interface SaveMerchantInput {
  id?: string;
  name: string;
  matchType: "exact" | "prefix";
  defaultCategoryId: string | null;
}

export async function saveMerchantRule(input: SaveMerchantInput): Promise<void> {
  const normalizedName = input.matchType === "exact" ? normalizeMerchantName(input.name) : normalizeMerchantPrefix(input.name);
  if (!input.name.trim() || !normalizedName) throw new Error("Preencha um nome ou prefixo válido.");
  if (input.name.length > 200 || normalizedName.length > 200) throw new Error("Nome ou chave excede o limite de 200 caracteres.");
  const snapshot = await loadMerchantSnapshot();
  if (input.id && !snapshot.rules.some(rule => rule.id === input.id)) throw new Error("Estabelecimento não encontrado. Recarregue o dicionário.");
  if (snapshot.rules.some(rule => rule.id !== input.id && rule.matchType === input.matchType && rule.normalizedName === normalizedName)) throw new Error("Este estabelecimento já está cadastrado. Edite a entrada existente.");
  if (input.defaultCategoryId && !snapshot.categories.some(category => category.cr6ca_categoryid === input.defaultCategoryId)) throw new Error("Selecione uma categoria de despesa ativa.");
  const payload = {
    cr6ca_name: input.name.trim(), cr6ca_normalized_name: normalizedName,
    cr6ca_match_type: typeCodes[input.matchType],
    "cr6ca_Default_Category@odata.bind": input.defaultCategoryId ? `/cr6ca_categories(${input.defaultCategoryId})` : null,
    statecode: 0,
  };
  const result = input.id
    ? await client.updateRecordAsync("cr6ca_merchants", input.id, payload)
    : await client.createRecordAsync("cr6ca_merchants", payload);
  if (!result.success) throw new Error(result.error?.message ?? "Erro ao salvar padrão. Recarregue antes de tentar novamente.");
  let verified: MerchantSnapshot;
  try { verified = await loadMerchantSnapshot(); }
  catch (error) { throw new Error(`Padrão salvo, mas não foi possível confirmar a leitura. Recarregue antes de repetir. ${error instanceof Error ? error.message : String(error)}`); }
  const saved = verified.rules.find(rule => rule.matchType === input.matchType && rule.normalizedName === normalizedName);
  if (!saved || saved.defaultCategoryId !== input.defaultCategoryId) throw new Error("Gravação enviada, mas o padrão não foi confirmado. Recarregue antes de tentar novamente.");
}

export async function deleteMerchantRule(id: string): Promise<void> {
  const result = await client.deleteRecordAsync("cr6ca_merchants", id);
  if (!result.success) throw new Error(result.error?.message ?? "Erro ao excluir estabelecimento.");
  const snapshot = await loadMerchantSnapshot();
  if (snapshot.rules.some(rule => rule.id === id)) throw new Error("A exclusão não foi confirmada. Recarregue o dicionário.");
}
