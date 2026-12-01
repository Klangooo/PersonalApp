import type {
  Cr6ca_expenses,
  Cr6ca_expensesBase,
} from "@/generated/models/Cr6ca_expensesModel";
import type { IGetAllOptions } from "@/generated/models/CommonModels";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import type { IOperationResult } from "@microsoft/power-apps/data";
import {
  buildInstallmentOccurrences,
  ExpenseType,
} from "@/lib/expense-helpers";

export type NewInstallmentFields = Pick<
  Cr6ca_expensesBase,
  | "cr6ca_name"
  | "cr6ca_amount"
  | "cr6ca_description"
  | "cr6ca_expense_type"
  | "cr6ca_Category@odata.bind"
  | "statecode"
>;

export interface PlanExpenseSeriesAdjustmentInput {
  series: readonly Cr6ca_expenses[];
  currentExpenseId: string;
  targetTotal: number | string;
  installmentDate: string;
  newInstallmentFields: NewInstallmentFields;
}

export interface ExpenseSeriesDenominatorUpdate {
  id: string;
  installmentNumber: number;
  totalInstallments: number;
}

export interface ExpenseSeriesDeletion {
  id: string;
  installmentNumber: number;
}

export type NewInstallmentPayload = Omit<Cr6ca_expensesBase, "cr6ca_expenseid">;

export interface ExpenseSeriesAdjustmentPlan {
  groupId: string;
  currentTotal: number;
  currentInstallment: number;
  targetTotal: number;
  creates: NewInstallmentPayload[];
  deletes: ExpenseSeriesDeletion[];
  denominatorUpdates: ExpenseSeriesDenominatorUpdate[];
}

export type ConfirmedExpenseSeriesAdjustmentPlan = ExpenseSeriesAdjustmentPlan & {
  seriesFingerprint: string;
};

export interface ExpenseSeriesService {
  getAll(options: IGetAllOptions): Promise<IOperationResult<Cr6ca_expenses[]>>;
  get(id: string): Promise<IOperationResult<Cr6ca_expenses>>;
  create(
    payload: Omit<Cr6ca_expensesBase, "cr6ca_expenseid">,
  ): Promise<IOperationResult<Cr6ca_expenses>>;
  update(
    id: string,
    changes: Partial<Omit<Cr6ca_expensesBase, "cr6ca_expenseid">>,
  ): Promise<IOperationResult<Cr6ca_expenses>>;
  delete(id: string): Promise<void>;
}

export interface ExpenseSeriesStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ExpenseSeriesLockProvider {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
}

export interface ExpenseSeriesDependencies {
  service: ExpenseSeriesService;
  storage: ExpenseSeriesStorage;
  locks: ExpenseSeriesLockProvider;
  createOperationId(): string;
}

export interface ExpenseSeriesAdjustmentInput {
  input: PlanExpenseSeriesAdjustmentInput;
  confirmedPlan: ConfirmedExpenseSeriesAdjustmentPlan;
  currentUpdatePayload: Partial<Omit<Cr6ca_expensesBase, "cr6ca_expenseid">>;
}

export interface PendingExpenseSeriesSummary {
  operationId: string;
  groupId: string;
  targetTotal: number;
  deleteInstallments: number[];
}

export interface ExpenseSeriesExecutionResult {
  status: "complete";
  operationId: string;
  createdInstallments: number[];
  deletedInstallments: number[];
}

interface PendingExpenseSeriesOperation {
  version: 1;
  operationId: string;
  groupId: string;
  currentExpenseId: string;
  targetTotal: number;
  plan: ExpenseSeriesAdjustmentPlan;
  baseline: BaselineFingerprint[];
  updatePayloads: Record<string, Partial<Omit<Cr6ca_expensesBase, "cr6ca_expenseid">>>;
  createdIds: Record<string, string>;
  completed: string[];
}

interface BaselineFingerprint {
  id: string;
  installmentNumber: number;
  before: string;
  after: string;
}

const expenseReadFields = [
  "cr6ca_expenseid",
  "cr6ca_group_id",
  "cr6ca_expense_type",
  "cr6ca_installment_number",
  "cr6ca_total_installments",
  "cr6ca_expense_date",
  "cr6ca_name",
  "cr6ca_amount",
  "cr6ca_description",
  "statecode",
  "statuscode",
  "_cr6ca_category_value",
  "_cr6ca_template_origin_value",
  "ownerid",
];

const trackedExpenseFields = [
  "cr6ca_expenseid",
  "cr6ca_group_id",
  "cr6ca_expense_type",
  "cr6ca_installment_number",
  "cr6ca_total_installments",
  "cr6ca_expense_date",
  "cr6ca_name",
  "cr6ca_amount",
  "cr6ca_description",
  "statecode",
  "statuscode",
  "_cr6ca_category_value",
  "_cr6ca_template_origin_value",
  "ownerid",
] as const;

export const EXPENSE_SERIES_PENDING_STORAGE_PREFIX = "personalapp:expense-series-operation:";

const defaultService: ExpenseSeriesService = {
  getAll: (options) => Cr6ca_expensesService.getAll(options),
  get: (id) => Cr6ca_expensesService.get(id),
  // The SDK forwards the record object unchanged; Dataverse supports setting a primary key on create.
  create: (payload) => Cr6ca_expensesService.create(payload),
  update: (id, changes) => Cr6ca_expensesService.update(id, changes),
  delete: (id) => Cr6ca_expensesService.delete(id),
};

const browserStorage: ExpenseSeriesStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
};

const browserLocks: ExpenseSeriesLockProvider = {
  request: async <T>(name: string, callback: () => Promise<T>) => {
    if (typeof navigator === "undefined" || !navigator.locks?.request) {
      throw new Error("Este navegador não oferece Web Locks; o ajuste de parcelas foi bloqueado sem salvar.");
    }
    return navigator.locks.request(name, { mode: "exclusive" }, callback);
  },
};

export const expenseSeriesDependencies: ExpenseSeriesDependencies = {
  service: defaultService,
  storage: browserStorage,
  locks: browserLocks,
  createOperationId: () => {
    if (typeof crypto === "undefined" || typeof crypto.randomUUID !== "function") {
      throw new Error("Não foi possível gerar uma identidade segura para a operação.");
    }
    return crypto.randomUUID();
  },
};

function storageKey(groupId: string): string {
  return `${EXPENSE_SERIES_PENDING_STORAGE_PREFIX}${groupId}`;
}

function lockName(groupId: string): string {
  return `personalapp:expense-series:${groupId}`;
}

function escapeODataString(value: string): string {
  return value.replace(/'/g, "''");
}

async function loadActiveSeries(
  groupId: string,
  service: ExpenseSeriesService,
): Promise<Cr6ca_expenses[]> {
  const rows: Cr6ca_expenses[] = [];
  const tokens = new Set<string>();
  let skipToken: string | undefined;
  do {
    const result = await service.getAll({
      filter: `statecode eq 0 and cr6ca_group_id eq '${escapeODataString(groupId)}'`,
      select: expenseReadFields,
      orderBy: ["cr6ca_installment_number asc", "cr6ca_expenseid asc"],
      maxPageSize: 5000,
      skipToken,
    });
    if (!result.success || !Array.isArray(result.data)) {
      throw new Error(result.error?.message ?? "Não foi possível carregar todas as parcelas da série.");
    }
    rows.push(...result.data);
    skipToken = result.skipToken;
    if (skipToken) {
      if (tokens.has(skipToken)) throw new Error("Falha ao carregar a série: token de paginação repetido.");
      tokens.add(skipToken);
    }
  } while (skipToken);
  return rows;
}

function getGroupId(input: PlanExpenseSeriesAdjustmentInput): string {
  const current = input.series.find((item) => item.cr6ca_expenseid === input.currentExpenseId);
  const groupId = current?.cr6ca_group_id;
  if (!groupId?.trim()) throw new Error("Não foi possível identificar o grupo da série.");
  return groupId;
}

function readPending(
  groupId: string,
  storage: ExpenseSeriesStorage,
): PendingExpenseSeriesOperation | null {
  let raw: string | null;
  try {
    raw = storage.getItem(storageKey(groupId));
  } catch {
    throw new Error("Não foi possível verificar a operação pendente neste navegador; nenhuma alteração foi iniciada.");
  }
  if (!raw) return null;
  try {
    const operation = JSON.parse(raw) as PendingExpenseSeriesOperation;
    if (
      operation.version !== 1 ||
      operation.groupId !== groupId ||
      !operation.operationId ||
      !operation.currentExpenseId ||
      !Number.isInteger(operation.targetTotal) ||
      operation.plan?.groupId !== groupId ||
      !Array.isArray(operation.plan.creates) ||
      !Array.isArray(operation.plan.deletes) ||
      !Array.isArray(operation.plan.denominatorUpdates) ||
      !Array.isArray(operation.baseline) ||
      !operation.updatePayloads ||
      !operation.createdIds ||
      !Array.isArray(operation.completed)
    ) {
      throw new Error("invalid");
    }
    return operation;
  } catch {
    throw new Error("Há uma operação de parcelas pendente que não pôde ser validada; nenhuma nova alteração foi iniciada.");
  }
}

function persistPending(
  operation: PendingExpenseSeriesOperation,
  storage: ExpenseSeriesStorage,
): void {
  try {
    storage.setItem(storageKey(operation.groupId), JSON.stringify(operation));
  } catch {
    throw new Error("Não foi possível salvar o progresso local da operação; nenhuma nova escrita foi iniciada.");
  }
}

function coreValues(expense: Cr6ca_expenses): Record<string, unknown> {
  return Object.fromEntries(trackedExpenseFields.map((field) => {
    let value = expense[field];
    if (field === "cr6ca_description") value ??= "";
    if (
      typeof value === "string" &&
      [
        "cr6ca_expenseid",
        "cr6ca_group_id",
        "_cr6ca_category_value",
        "_cr6ca_template_origin_value",
        "ownerid",
      ].includes(field)
    ) {
      value = value.toLowerCase();
    }
    return [field, value];
  }));
}

async function fingerprint(expense: Cr6ca_expenses): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("Este navegador não oferece verificação criptográfica local; o ajuste foi bloqueado sem salvar.");
  }
  const bytes = new TextEncoder().encode(JSON.stringify(coreValues(expense)));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest].map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function seriesFingerprint(rows: Cr6ca_expenses[]): Promise<string> {
  const contents = rows
    .map(coreValues)
    .sort((left, right) =>
      String(left.cr6ca_expenseid).localeCompare(String(right.cr6ca_expenseid)),
    );
  if (typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("Este navegador não oferece verificação criptográfica local; o ajuste foi bloqueado sem salvar.");
  }
  const digest = new Uint8Array(await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(contents)),
  ));
  return [...digest].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function applyChanges(
  expense: Cr6ca_expenses,
  changes: Partial<Omit<Cr6ca_expensesBase, "cr6ca_expenseid">>,
): Cr6ca_expenses {
  const updated = { ...expense, ...changes };
  const categoryBind = changes["cr6ca_Category@odata.bind"];
  const categoryId = categoryBind?.match(/^\/cr6ca_categories\(([^)]+)\)$/)?.[1];
  if (categoryId) updated._cr6ca_category_value = categoryId.toLowerCase();
  return updated;
}

function sameCreatePayload(
  expense: Cr6ca_expenses,
  payload: Omit<Cr6ca_expensesBase, "cr6ca_expenseid"> & { cr6ca_expenseid: string },
): boolean {
  if (
    expense.cr6ca_expenseid !== payload.cr6ca_expenseid ||
    expense.statecode !== 0 ||
    expense.cr6ca_group_id?.toLowerCase() !== payload.cr6ca_group_id?.toLowerCase() ||
    expense.cr6ca_expense_type !== payload.cr6ca_expense_type ||
    expense.cr6ca_installment_number !== payload.cr6ca_installment_number ||
    expense.cr6ca_total_installments !== payload.cr6ca_total_installments ||
    expense.cr6ca_expense_date !== payload.cr6ca_expense_date ||
    expense.cr6ca_name !== payload.cr6ca_name ||
    expense.cr6ca_amount !== payload.cr6ca_amount ||
    (expense.cr6ca_description ?? "") !== (payload.cr6ca_description ?? "")
  ) {
    return false;
  }
  const categoryBind = payload["cr6ca_Category@odata.bind"];
  const categoryMatch = categoryBind?.match(/^\/cr6ca_categories\(([^)]+)\)$/);
  return !categoryBind || (
    !!categoryMatch &&
    expense._cr6ca_category_value?.toLowerCase() === categoryMatch[1].toLowerCase()
  );
}

async function assertKnownState(
  operation: PendingExpenseSeriesOperation,
  rows: Cr6ca_expenses[],
): Promise<void> {
  const currentById = new Map(rows.map((row) => [row.cr6ca_expenseid, row]));
  const baselineById = new Map(operation.baseline.map((row) => [row.id, row]));
  const deleteIds = new Set(operation.plan.deletes.map((item) => item.id));
  const createById = new Map(
    Object.entries(operation.createdIds).map(([number, id]) => [
      id,
      operation.plan.creates.find((item) => item.cr6ca_installment_number === Number(number))!,
    ]),
  );

  for (const [id, current] of currentById) {
    const baseline = baselineById.get(id);
    if (baseline) {
      const currentFingerprint = await fingerprint(current);
      if (deleteIds.has(id)) {
        if (currentFingerprint !== baseline.before) {
          throw new Error("A série mudou fora da operação pendente; revise as alterações antes de retomar.");
        }
        continue;
      }
      if (currentFingerprint !== baseline.before && currentFingerprint !== baseline.after) {
        throw new Error("Uma parcela foi alterada fora da operação pendente; ajuste bloqueado para revisão.");
      }
      continue;
    }
    const createPayload = createById.get(id);
    if (!createPayload || !sameCreatePayload(current, {
      ...createPayload,
      cr6ca_expenseid: id,
    })) {
      throw new Error("A série contém uma parcela que não pertence à operação pendente; ajuste bloqueado.");
    }
  }
}

async function hasExpectedFinalState(operation: PendingExpenseSeriesOperation, rows: Cr6ca_expenses[]): Promise<boolean> {
  const byId = new Map(rows.map((row) => [row.cr6ca_expenseid, row]));
  const deletedIds = new Set(operation.plan.deletes.map((item) => item.id));
  if ([...deletedIds].some((id) => byId.has(id))) return false;
  for (const baseline of operation.baseline) {
    if (deletedIds.has(baseline.id)) continue;
    const current = byId.get(baseline.id);
    if (!current || await fingerprint(current) !== baseline.after) {
      return false;
    }
  }
  for (const [number, id] of Object.entries(operation.createdIds)) {
    const payload = operation.plan.creates.find(
      (item) => item.cr6ca_installment_number === Number(number),
    );
    const current = byId.get(id);
    if (!payload || !current || !sameCreatePayload(current, { ...payload, cr6ca_expenseid: id })) {
      return false;
    }
  }
  return true;
}

function addCompleted(operation: PendingExpenseSeriesOperation, key: string, storage: ExpenseSeriesStorage): void {
  if (operation.completed.includes(key)) return;
  operation.completed.push(key);
  persistPending(operation, storage);
}

async function reconcileAfterFailure(
  operation: PendingExpenseSeriesOperation,
  dependencies: ExpenseSeriesDependencies,
  key: string,
  isApplied: (rows: Cr6ca_expenses[]) => boolean | Promise<boolean>,
): Promise<boolean> {
  try {
    const rows = await loadActiveSeries(operation.groupId, dependencies.service);
    await assertKnownState(operation, rows);
    if (!await isApplied(rows)) return false;
    addCompleted(operation, key, dependencies.storage);
    return true;
  } catch {
    return false;
  }
}

function operationError(message: string, operationId: string, cause?: unknown): Error {
  const detail = cause instanceof Error ? ` ${cause.message}` : "";
  const error = new Error(`${message}${detail} A operação ${operationId} foi preservada para retomada segura.`);
  Object.assign(error, { operationId, partial: true });
  return error;
}

async function runPending(
  operation: PendingExpenseSeriesOperation,
  dependencies: ExpenseSeriesDependencies,
): Promise<ExpenseSeriesExecutionResult> {
  let rows = await loadActiveSeries(operation.groupId, dependencies.service);
  await assertKnownState(operation, rows);

  for (const create of operation.plan.creates) {
    const number = create.cr6ca_installment_number!;
    const id = operation.createdIds[String(number)];
    const key = `create:${number}`;
    if (operation.completed.includes(key)) continue;
    const existing = rows.find((row) => row.cr6ca_expenseid === id);
    if (existing) {
      if (!sameCreatePayload(existing, { ...create, cr6ca_expenseid: id })) {
        throw operationError(`A identidade determinística da parcela ${number} está ocupada por dados diferentes.`, operation.operationId);
      }
      addCompleted(operation, key, dependencies.storage);
      continue;
    }
    try {
      const result = await dependencies.service.create({
        ...create,
        cr6ca_expenseid: id,
      } as Omit<Cr6ca_expensesBase, "cr6ca_expenseid">);
      if (!result.success) throw result.error ?? new Error("A criação da parcela falhou.");
      addCompleted(operation, key, dependencies.storage);
    } catch (cause) {
      let existing: IOperationResult<Cr6ca_expenses>;
      try {
        existing = await dependencies.service.get(id);
      } catch {
        throw operationError(`Não foi possível verificar a identidade da parcela ${number}.`, operation.operationId, cause);
      }
      if (!existing.success || !existing.data) {
        throw operationError(`Não foi possível confirmar a criação da parcela ${number}.`, operation.operationId, cause);
      }
      if (!sameCreatePayload(existing.data, { ...create, cr6ca_expenseid: id })) {
        throw operationError(`A identidade determinística da parcela ${number} pertence a outro registro ou a dados diferentes.`, operation.operationId);
      }
      addCompleted(operation, key, dependencies.storage);
    }
    rows = await loadActiveSeries(operation.groupId, dependencies.service);
    await assertKnownState(operation, rows);
  }

  for (const [id, changes] of Object.entries(operation.updatePayloads)) {
    const key = `update:${id}`;
    if (operation.completed.includes(key)) continue;
    const current = rows.find((row) => row.cr6ca_expenseid === id);
    const baseline = operation.baseline.find((row) => row.id === id);
    if (!current || !baseline) {
      throw operationError("Uma parcela que deveria ser mantida não foi encontrada.", operation.operationId);
    }
    if (await fingerprint(current) === baseline.after) {
      addCompleted(operation, key, dependencies.storage);
      continue;
    }
    if (await fingerprint(current) !== baseline.before) {
      throw operationError("Uma parcela mudou fora do plano confirmado.", operation.operationId);
    }
    try {
      const result = await dependencies.service.update(id, changes);
      if (!result.success) throw result.error ?? new Error("A atualização da parcela falhou.");
      addCompleted(operation, key, dependencies.storage);
    } catch (cause) {
      const recovered = await reconcileAfterFailure(
        operation,
        dependencies,
        key,
        async (fresh) => {
          const row = fresh.find((item) => item.cr6ca_expenseid === id);
          return !!row && await fingerprint(row) === baseline.after;
        },
      );
      if (!recovered) {
        throw operationError("Não foi possível confirmar a atualização das parcelas.", operation.operationId, cause);
      }
    }
    rows = await loadActiveSeries(operation.groupId, dependencies.service);
    await assertKnownState(operation, rows);
  }

  for (const deletion of operation.plan.deletes) {
    const key = `delete:${deletion.id}`;
    if (operation.completed.includes(key)) continue;
    if (!rows.some((row) => row.cr6ca_expenseid === deletion.id)) {
      addCompleted(operation, key, dependencies.storage);
      continue;
    }
    try {
      await dependencies.service.delete(deletion.id);
      addCompleted(operation, key, dependencies.storage);
    } catch (cause) {
      const recovered = await reconcileAfterFailure(
        operation,
        dependencies,
        key,
        (fresh) => !fresh.some((row) => row.cr6ca_expenseid === deletion.id),
      );
      if (!recovered) {
        throw operationError(`Não foi possível confirmar a exclusão da parcela ${deletion.installmentNumber}.`, operation.operationId, cause);
      }
    }
    rows = await loadActiveSeries(operation.groupId, dependencies.service);
    await assertKnownState(operation, rows);
  }

  rows = await loadActiveSeries(operation.groupId, dependencies.service);
  await assertKnownState(operation, rows);
  if (!await hasExpectedFinalState(operation, rows)) {
    throw operationError("A leitura final não confirmou o estado esperado da série.", operation.operationId);
  }

  try {
    dependencies.storage.removeItem(storageKey(operation.groupId));
  } catch {
    throw operationError("A série foi atualizada, mas não foi possível limpar o registro local de recuperação.", operation.operationId);
  }

  return {
    status: "complete",
    operationId: operation.operationId,
    createdInstallments: operation.plan.creates.map((item) => item.cr6ca_installment_number!),
    deletedInstallments: operation.plan.deletes.map((item) => item.installmentNumber),
  };
}

export async function previewExpenseSeriesAdjustment(
  input: PlanExpenseSeriesAdjustmentInput,
  dependencies: ExpenseSeriesDependencies = expenseSeriesDependencies,
): Promise<ConfirmedExpenseSeriesAdjustmentPlan> {
  const groupId = getGroupId(input);
  return dependencies.locks.request(lockName(groupId), async () => {
    if (readPending(groupId, dependencies.storage)) {
      throw new Error("Há um ajuste anterior pendente para esta série. Retome-o antes de iniciar outro.");
    }
    const series = await loadActiveSeries(groupId, dependencies.service);
    const plan = planExpenseSeriesAdjustment({ ...input, series });
    return { ...plan, seriesFingerprint: await seriesFingerprint(series) };
  });
}

export async function withExpenseSeriesEditLock<T>(
  groupId: string,
  currentExpenseId: string,
  expectedTotal: number,
  expectedInstallment: number,
  callback: (service: ExpenseSeriesService, series: Cr6ca_expenses[]) => Promise<T>,
  dependencies: ExpenseSeriesDependencies = expenseSeriesDependencies,
): Promise<T> {
  return dependencies.locks.request(lockName(groupId), async () => {
    if (readPending(groupId, dependencies.storage)) {
      throw new Error("Há um ajuste anterior pendente para esta série. Retome-o antes de editar.");
    }
    const series = await loadActiveSeries(groupId, dependencies.service);
    const current = series.find((item) => item.cr6ca_expenseid === currentExpenseId);
    const numbers = new Set<number>();
    if (
      !current ||
      current.cr6ca_installment_number !== expectedInstallment ||
      current.cr6ca_total_installments !== expectedTotal ||
      series.some((item) => {
        const number = item.cr6ca_installment_number;
        const duplicate = !Number.isInteger(number) || numbers.has(number!);
        if (number != null) numbers.add(number);
        return (
          item.cr6ca_expense_type !== ExpenseType.Parcelada ||
          item.cr6ca_total_installments !== expectedTotal ||
          duplicate
        );
      })
    ) {
      throw new Error("A série mudou ou está inconsistente. Recarregue-a antes de editar.");
    }
    return callback(dependencies.service, series);
  });
}

function deterministicExpenseId(operationId: string, installmentNumber: number): string {
  const hex = operationId.replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex) || installmentNumber > 0xffffffffffff) {
    throw new Error("Não foi possível gerar um identificador determinístico para a parcela.");
  }
  const complete = `${hex.slice(0, 20)}${installmentNumber.toString(16).padStart(12, "0")}`;
  return `${complete.slice(0, 8)}-${complete.slice(8, 12)}-${complete.slice(12, 16)}-${complete.slice(16, 20)}-${complete.slice(20)}`;
}

function buildUpdatePayloads(
  plan: ExpenseSeriesAdjustmentPlan,
  baseline: Cr6ca_expenses[],
  currentExpenseId: string,
  currentUpdatePayload: Partial<Omit<Cr6ca_expensesBase, "cr6ca_expenseid">>,
): Record<string, Partial<Omit<Cr6ca_expensesBase, "cr6ca_expenseid">>> {
  if (
    currentUpdatePayload.cr6ca_group_id !== undefined ||
    (currentUpdatePayload.cr6ca_expense_type !== undefined &&
      currentUpdatePayload.cr6ca_expense_type !== ExpenseType.Parcelada) ||
    (currentUpdatePayload.cr6ca_installment_number !== undefined &&
      currentUpdatePayload.cr6ca_installment_number !== plan.currentInstallment)
  ) {
    throw new Error("Não é permitido converter a despesa, mudar o grupo ou renumerar a parcela durante o ajuste.");
  }
  const deleted = new Set(plan.deletes.map((item) => item.id));
  const payloads: Record<string, Partial<Omit<Cr6ca_expensesBase, "cr6ca_expenseid">>> = {};
  for (const item of plan.denominatorUpdates) {
    if (!deleted.has(item.id)) payloads[item.id] = { cr6ca_total_installments: plan.targetTotal };
  }
  if (!payloads[currentExpenseId]) throw new Error("A parcela aberta não será mantida no ajuste.");
  payloads[currentExpenseId] = {
    ...payloads[currentExpenseId],
    ...currentUpdatePayload,
    cr6ca_total_installments: plan.targetTotal,
  };
  const current = baseline.find((item) => item.cr6ca_expenseid === currentExpenseId);
  if (!current) throw new Error("A parcela aberta não foi encontrada na série.");
  if (typeof currentUpdatePayload.cr6ca_amount === "number") {
    for (const item of baseline) {
      if (
        item.cr6ca_expenseid !== currentExpenseId &&
        !deleted.has(item.cr6ca_expenseid) &&
        item.cr6ca_expense_date &&
        current.cr6ca_expense_date &&
        item.cr6ca_expense_date > current.cr6ca_expense_date
      ) {
        payloads[item.cr6ca_expenseid] = {
          ...payloads[item.cr6ca_expenseid],
          cr6ca_amount: currentUpdatePayload.cr6ca_amount,
        };
      }
    }
  }
  return payloads;
}

export async function executeExpenseSeriesAdjustment(
  request: ExpenseSeriesAdjustmentInput,
  dependencies: ExpenseSeriesDependencies = expenseSeriesDependencies,
): Promise<ExpenseSeriesExecutionResult> {
  const groupId = getGroupId(request.input);
  return dependencies.locks.request(lockName(groupId), async () => {
    if (readPending(groupId, dependencies.storage)) {
      throw new Error("Há um ajuste anterior pendente para esta série. Retome-o antes de iniciar outro.");
    }
    const baseline = await loadActiveSeries(groupId, dependencies.service);
    const plan = planExpenseSeriesAdjustment({ ...request.input, series: baseline });
    const { seriesFingerprint: confirmedFingerprint, ...confirmedPlan } = request.confirmedPlan;
    if (
      confirmedFingerprint !== await seriesFingerprint(baseline) ||
      JSON.stringify(plan) !== JSON.stringify(confirmedPlan)
    ) {
      throw new Error("A série mudou desde a confirmação. Revise novamente o plano antes de salvar.");
    }
    const operationId = dependencies.createOperationId();
    const createdIds = Object.fromEntries(
      plan.creates.map((item) => [
        String(item.cr6ca_installment_number),
        deterministicExpenseId(operationId, item.cr6ca_installment_number!),
      ]),
    );
    if (Object.values(createdIds).some((id) => baseline.some((row) => row.cr6ca_expenseid === id))) {
      throw new Error("A identidade reservada para uma nova parcela já existe; ajuste bloqueado sem escrita.");
    }
    const updatePayloads = buildUpdatePayloads(
      plan,
      baseline,
      request.input.currentExpenseId,
      request.currentUpdatePayload,
    );
    const baselineFingerprints = await Promise.all(baseline.map(async (row) => {
      const after = applyChanges(row, updatePayloads[row.cr6ca_expenseid] ?? {});
      return {
        id: row.cr6ca_expenseid,
        installmentNumber: row.cr6ca_installment_number ?? 0,
        before: await fingerprint(row),
        after: await fingerprint(after),
      };
    }));
    const operation: PendingExpenseSeriesOperation = {
      version: 1,
      operationId,
      groupId,
      currentExpenseId: request.input.currentExpenseId,
      targetTotal: plan.targetTotal,
      plan,
      baseline: baselineFingerprints,
      updatePayloads,
      createdIds,
      completed: [],
    };
    persistPending(operation, dependencies.storage);
    return runPending(operation, dependencies);
  });
}

export async function getPendingExpenseSeriesAdjustment(
  groupId: string,
  dependencies: ExpenseSeriesDependencies = expenseSeriesDependencies,
): Promise<PendingExpenseSeriesSummary | null> {
  return dependencies.locks.request(lockName(groupId), async () => {
    const operation = readPending(groupId, dependencies.storage);
    if (!operation) return null;
    return {
      operationId: operation.operationId,
      groupId: operation.groupId,
      targetTotal: operation.targetTotal,
      deleteInstallments: operation.plan.deletes.map((item) => item.installmentNumber),
    };
  });
}

export async function resumeExpenseSeriesAdjustment(
  groupId: string,
  dependencies: ExpenseSeriesDependencies = expenseSeriesDependencies,
): Promise<ExpenseSeriesExecutionResult> {
  return dependencies.locks.request(lockName(groupId), async () => {
    const operation = readPending(groupId, dependencies.storage);
    if (!operation) throw new Error("Não há ajuste pendente para retomar nesta série.");
    return runPending(operation, dependencies);
  });
}

function parseTargetTotal(value: number | string): number {
  if (typeof value === "string" && !value.trim()) {
    throw new Error("Informe o total de parcelas.");
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error("O total de parcelas deve ser um número inteiro maior que zero.");
  }
  return parsed;
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateNewInstallmentFields(fields: NewInstallmentFields): void {
  if (fields.cr6ca_expense_type !== ExpenseType.Parcelada) {
    throw new Error("Os novos registros devem manter o tipo de despesa parcelada.");
  }
  if (fields.statecode !== 0) {
    throw new Error("Os novos registros devem ser criados como despesas ativas.");
  }
  if (!fields.cr6ca_name?.trim()) {
    throw new Error("Informe o estabelecimento das novas parcelas.");
  }
  if (
    typeof fields.cr6ca_amount !== "number" ||
    !Number.isFinite(fields.cr6ca_amount) ||
    fields.cr6ca_amount < 0
  ) {
    throw new Error("Informe um valor válido para as parcelas.");
  }
  if (!fields["cr6ca_Category@odata.bind"]?.trim()) {
    throw new Error("Informe uma categoria de despesa para as novas parcelas.");
  }
}

export function planExpenseSeriesAdjustment(
  input: PlanExpenseSeriesAdjustmentInput,
): ExpenseSeriesAdjustmentPlan {
  const targetTotal = parseTargetTotal(input.targetTotal);
  if (!isValidDateOnly(input.installmentDate)) {
    throw new Error("Informe uma data válida para as parcelas.");
  }
  validateNewInstallmentFields(input.newInstallmentFields);

  const activeSeries = input.series.filter((expense) => expense.statecode === 0);
  if (activeSeries.length === 0) {
    throw new Error("A série ativa de parcelas está vazia.");
  }

  const currentMatches = activeSeries.filter(
    (expense) => expense.cr6ca_expenseid === input.currentExpenseId,
  );
  if (currentMatches.length !== 1) {
    throw new Error("A despesa aberta deve aparecer uma única vez na série ativa.");
  }
  const currentExpense = currentMatches[0];
  if (currentExpense.cr6ca_expense_type !== ExpenseType.Parcelada) {
    throw new Error("A despesa aberta não é parcelada.");
  }

  const groupId = currentExpense.cr6ca_group_id;
  if (!groupId?.trim()) {
    throw new Error("A série de parcelas não possui identificador de grupo.");
  }

  if (
    activeSeries.some(
      (expense) =>
        !expense.cr6ca_expenseid ||
        expense.cr6ca_group_id !== groupId ||
        expense.cr6ca_expense_type !== ExpenseType.Parcelada,
    )
  ) {
    throw new Error("A série ativa contém um identificador de grupo ausente ou uma despesa não parcelada.");
  }

  const seenIds = new Set<string>();
  const seenNumbers = new Set<number>();
  for (const expense of activeSeries) {
    const id = expense.cr6ca_expenseid;
    const installmentNumber = expense.cr6ca_installment_number;
    const total = expense.cr6ca_total_installments;
    if (seenIds.has(id)) throw new Error("A série ativa contém identificadores de registro duplicados.");
    seenIds.add(id);

    if (
      !Number.isInteger(installmentNumber) ||
      !installmentNumber ||
      installmentNumber < 1 ||
      !Number.isInteger(total) ||
      !total ||
      total < 1
    ) {
      throw new Error("A série ativa contém um número de parcela ou total inválido.");
    }
    if (seenNumbers.has(installmentNumber)) {
      throw new Error("A série ativa contém números de parcela duplicados.");
    }
    seenNumbers.add(installmentNumber);
  }

  const currentInstallment = currentExpense.cr6ca_installment_number;
  const currentTotal = currentExpense.cr6ca_total_installments;
  if (!currentInstallment || !currentTotal) {
    throw new Error("A despesa aberta possui número de parcela ou total inválido.");
  }
  if (targetTotal < currentInstallment) {
    throw new Error("O novo total não pode ser menor que o número da parcela atual.");
  }
  if (
    activeSeries.some(
      (expense) =>
        expense.cr6ca_total_installments !== currentTotal ||
        (expense.cr6ca_installment_number ?? 0) > currentTotal,
    )
  ) {
    throw new Error("A série ativa possui totais de parcelas inconsistentes.");
  }

  const deletions = activeSeries
    .filter(
      (expense) =>
        (expense.cr6ca_installment_number ?? 0) > targetTotal &&
        (expense.cr6ca_installment_number ?? 0) > currentInstallment,
    )
    .sort(
      (a, b) =>
        (a.cr6ca_installment_number ?? 0) - (b.cr6ca_installment_number ?? 0),
    )
    .map((expense) => ({
      id: expense.cr6ca_expenseid,
      installmentNumber: expense.cr6ca_installment_number!,
    }));

  if (targetTotal === currentTotal) {
    return {
      groupId,
      currentTotal,
      currentInstallment,
      targetTotal,
      creates: [],
      deletes: [],
      denominatorUpdates: [],
    };
  }

  const occurrences = new Map(
    buildInstallmentOccurrences(
      input.installmentDate,
      currentInstallment,
      targetTotal,
      groupId,
    ).map((occurrence) => [occurrence.installmentNumber, occurrence.date]),
  );
  const creates: NewInstallmentPayload[] = [];
  for (let installmentNumber = currentTotal + 1; installmentNumber <= targetTotal; installmentNumber++) {
    if (seenNumbers.has(installmentNumber)) continue;
    const date = occurrences.get(installmentNumber);
    if (!date) throw new Error("Não foi possível calcular a data de uma parcela.");
    creates.push({
      ...input.newInstallmentFields,
      cr6ca_expense_date: `${date}T00:00:00Z`,
      cr6ca_group_id: groupId,
      cr6ca_installment_number: installmentNumber,
      cr6ca_total_installments: targetTotal,
    });
  }

  const denominatorUpdates = activeSeries
    .filter((expense) => (expense.cr6ca_installment_number ?? 0) <= targetTotal)
    .sort(
      (a, b) =>
        (a.cr6ca_installment_number ?? 0) - (b.cr6ca_installment_number ?? 0),
    )
    .map((expense) => ({
      id: expense.cr6ca_expenseid,
      installmentNumber: expense.cr6ca_installment_number!,
      totalInstallments: targetTotal,
    }));

  return {
    groupId,
    currentTotal,
    currentInstallment,
    targetTotal,
    creates,
    deletes: deletions,
    denominatorUpdates,
  };
}
