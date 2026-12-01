import { describe, expect, it, vi } from "vitest";
vi.mock("@/generated/services/Cr6ca_expensesService", () => ({
  Cr6ca_expensesService: {
    getAll: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { IGetAllOptions } from "@/generated/models/CommonModels";
import { ExpenseType } from "@/lib/expense-helpers";
import {
  executeExpenseSeriesAdjustment,
  EXPENSE_SERIES_PENDING_STORAGE_PREFIX,
  getPendingExpenseSeriesAdjustment,
  planExpenseSeriesAdjustment,
  previewExpenseSeriesAdjustment,
  resumeExpenseSeriesAdjustment,
  type ExpenseSeriesDependencies,
  type ExpenseSeriesService,
  type PlanExpenseSeriesAdjustmentInput,
  withExpenseSeriesEditLock,
} from "@/lib/expense-series-operations";

const groupId = "series-1";

function expense(
  installmentNumber: number,
  totalInstallments: number,
  overrides: Partial<Cr6ca_expenses> = {},
): Cr6ca_expenses {
  return {
    cr6ca_expenseid: `expense-${installmentNumber}`,
    cr6ca_group_id: groupId,
    cr6ca_expense_type: ExpenseType.Parcelada,
    cr6ca_installment_number: installmentNumber,
    cr6ca_total_installments: totalInstallments,
    cr6ca_expense_date: `2026-${String(installmentNumber + 2).padStart(2, "0")}-15T00:00:00Z`,
    cr6ca_name: `Shop ${installmentNumber}`,
    cr6ca_amount: installmentNumber * 10,
    cr6ca_description: `Description ${installmentNumber}`,
    _cr6ca_category_value: "category-original",
    statecode: 0,
    ownerid: "owner-1",
    "cr6ca_Category@odata.bind": "/cr6ca_categories(category-original)",
    ...overrides,
  };
}

function plan(
  series: Cr6ca_expenses[],
  targetTotal: number | string,
  current: Cr6ca_expenses = expense(3, 6),
) {
  return planExpenseSeriesAdjustment({
    series,
    currentExpenseId: current.cr6ca_expenseid,
    targetTotal,
    installmentDate: "2026-05-15",
    newInstallmentFields: {
      cr6ca_name: "Confirmed shop",
      cr6ca_description: "Confirmed description",
      cr6ca_amount: 12.34,
      cr6ca_expense_type: ExpenseType.Parcelada,
      "cr6ca_Category@odata.bind": "/cr6ca_categories(confirmed-category)",
      statecode: 0,
    },
  });
}

function seriesInput(
  series: Cr6ca_expenses[],
  targetTotal: number | string,
  current: Cr6ca_expenses = expense(3, 6),
): PlanExpenseSeriesAdjustmentInput {
  return {
    series,
    currentExpenseId: current.cr6ca_expenseid,
    targetTotal,
    installmentDate: "2026-05-15",
    newInstallmentFields: {
      cr6ca_name: "Confirmed shop",
      cr6ca_description: "Confirmed description",
      cr6ca_amount: 12.34,
      cr6ca_expense_type: ExpenseType.Parcelada,
      "cr6ca_Category@odata.bind": "/cr6ca_categories(confirmed-category)",
      statecode: 0,
    },
  };
}

function createHarness(initial: Cr6ca_expenses[]) {
  const rows = new Map(initial.map((row) => [row.cr6ca_expenseid, structuredClone(row)]));
  const writes: Array<{ type: string; id: string; payload?: Record<string, unknown> }> = [];
  const reads: IGetAllOptions[] = [];
  const memory = new Map<string, string>();
  let lockTail = Promise.resolve();
  const service: ExpenseSeriesService = {
    getAll: async (options) => {
      reads.push(options);
      const selected = [...rows.values()]
        .filter((row) =>
          row.statecode === 0 &&
          row.cr6ca_group_id === groupId &&
          (options.skipToken === "next" ? row.cr6ca_installment_number! > 5 : row.cr6ca_installment_number! <= 5),
        )
        .sort((a, b) => a.cr6ca_installment_number! - b.cr6ca_installment_number!);
      return {
        success: true,
        data: structuredClone(selected),
        skipToken: options.skipToken ? undefined : "next",
      };
    },
    get: async (id) => {
      const row = rows.get(id);
      return row
        ? { success: true, data: structuredClone(row) }
        : { success: false, data: undefined as never, error: new Error("Missing") };
    },
    create: async (payload) => {
      const id = "cr6ca_expenseid" in payload ? String(payload.cr6ca_expenseid) : "";
      writes.push({ type: "create", id, payload: payload as Record<string, unknown> });
      if (!id) return { success: false, data: undefined as never, error: new Error("Missing deterministic ID") };
      if (rows.has(id)) return { success: false, data: undefined as never, error: new Error("Duplicate primary key") };
      rows.set(id, {
        ...payload,
        cr6ca_expenseid: id,
        _cr6ca_category_value: String(payload["cr6ca_Category@odata.bind"] ?? "").match(/\(([^)]+)\)/)?.[1],
        ownerid: "owner-1",
      } as Cr6ca_expenses);
      return { success: true, data: structuredClone(rows.get(id)!) };
    },
    update: async (id, changes) => {
      writes.push({ type: "update", id, payload: changes as Record<string, unknown> });
      const row = rows.get(id);
      if (!row) return { success: false, data: undefined as never, error: new Error("Missing") };
      rows.set(id, { ...row, ...changes });
      return { success: true, data: structuredClone(rows.get(id)!) };
    },
    delete: async (id) => {
      writes.push({ type: "delete", id });
      rows.delete(id);
    },
  };
  const dependencies: ExpenseSeriesDependencies = {
    service,
    storage: {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
      removeItem: (key) => { memory.delete(key); },
    },
    locks: {
      request: async (_name, callback) => {
        const previous = lockTail;
        let release!: () => void;
        lockTail = new Promise<void>((resolve) => { release = resolve; });
        await previous;
        try {
          return await callback();
        } finally {
          release();
        }
      },
    },
    createOperationId: () => "9f0e2e4a-8fc7-42c6-9ff1-a001a1b20000",
  };

  return { rows, writes, reads, memory, dependencies };
}

describe("planExpenseSeriesAdjustment", () => {
  it("plans only installments 7 through 10 when increasing 3/6 to 3/10", () => {
    const series = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const result = plan(series, 10);

    expect(result.creates.map((item) => item.cr6ca_installment_number)).toEqual([7, 8, 9, 10]);
    expect(result.deletes).toEqual([]);
    expect(result.denominatorUpdates.map((item) => item.id)).toEqual(
      series.map((item) => item.cr6ca_expenseid),
    );
    expect(result.denominatorUpdates.every((item) => item.totalInstallments === 10)).toBe(true);
  });

  it("plans only installments 7 through 10 for deletion when reducing 3/10 to 3/6", () => {
    const series = Array.from({ length: 10 }, (_, index) => expense(index + 1, 10));
    const result = plan(series, 6, expense(3, 10));

    expect(result.creates).toEqual([]);
    expect(result.deletes.map((item) => item.installmentNumber)).toEqual([7, 8, 9, 10]);
    expect(result.denominatorUpdates.map((item) => item.installmentNumber)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(result.denominatorUpdates.every((item) => item.totalInstallments === 6)).toBe(true);
  });

  it("allows 1/1 and does not create, delete, or update an unchanged total", () => {
    const result = plan([expense(1, 1)], 1, expense(1, 1));

    expect(result.creates).toEqual([]);
    expect(result.deletes).toEqual([]);
    expect(result.denominatorUpdates).toEqual([]);
  });

  it("does not recreate historical holes when increasing a sparse series", () => {
    const series = [1, 2, 4, 5, 6].map((number) => expense(number, 6));
    const result = plan(series, 8, expense(4, 6));

    expect(result.creates.map((item) => item.cr6ca_installment_number)).toEqual([7, 8]);
    expect(result.denominatorUpdates.map((item) => item.installmentNumber)).toEqual([1, 2, 4, 5, 6]);
    expect(result.creates.map((item) => item.cr6ca_expense_date)).toEqual([
      "2026-08-15T00:00:00Z",
      "2026-09-15T00:00:00Z",
    ]);
  });

  it("preserves existing IDs, fields, and dates without mutating source records", () => {
    const series = [expense(1, 6), expense(3, 6), expense(6, 6)];
    const before = structuredClone(series);
    const result = plan(series, 8);

    expect(series).toEqual(before);
    expect(result.denominatorUpdates.map((item) => item.id)).toEqual(
      series.map((item) => item.cr6ca_expenseid),
    );
    expect(result.creates.map((item) => item.cr6ca_expense_date)).toEqual([
      "2026-09-15T00:00:00Z",
      "2026-10-15T00:00:00Z",
    ]);
  });

  it("uses only the confirmed form fields for new installment payloads", () => {
    const result = plan(Array.from({ length: 6 }, (_, index) => expense(index + 1, 6)), 7);
    const created = result.creates[0];

    expect(created).toMatchObject({
      cr6ca_name: "Confirmed shop",
      cr6ca_description: "Confirmed description",
      cr6ca_amount: 12.34,
      cr6ca_expense_type: ExpenseType.Parcelada,
      "cr6ca_Category@odata.bind": "/cr6ca_categories(confirmed-category)",
      cr6ca_group_id: groupId,
      cr6ca_installment_number: 7,
      cr6ca_total_installments: 7,
      statecode: 0,
    });
    expect("cr6ca_expenseid" in created).toBe(false);
  });

  it("anchors new dates to the edited installment date and clamps month ends", () => {
    const series = Array.from({ length: 3 }, (_, index) => expense(index + 1, 3));
    const endOfMonth = planExpenseSeriesAdjustment({
      series,
      currentExpenseId: "expense-2",
      targetTotal: 5,
      installmentDate: "2026-01-31",
      newInstallmentFields: {
        cr6ca_name: "Shop",
        cr6ca_amount: 5,
        cr6ca_expense_type: ExpenseType.Parcelada,
        "cr6ca_Category@odata.bind": "/cr6ca_categories(category)",
        statecode: 0,
      },
    });

    expect(endOfMonth.creates.map((item) => item.cr6ca_expense_date)).toEqual([
      "2026-03-31T00:00:00Z",
      "2026-04-30T00:00:00Z",
    ]);
  });

  it("handles year rollover and leap-year February", () => {
    const series = [expense(1, 2), expense(2, 2)];
    const rollover = planExpenseSeriesAdjustment({
      series,
      currentExpenseId: "expense-2",
      targetTotal: 4,
      installmentDate: "2027-12-31",
      newInstallmentFields: {
        cr6ca_name: "Shop",
        cr6ca_amount: 5,
        cr6ca_expense_type: ExpenseType.Parcelada,
        "cr6ca_Category@odata.bind": "/cr6ca_categories(category)",
        statecode: 0,
      },
    });

    expect(rollover.creates.map((item) => item.cr6ca_expense_date)).toEqual([
      "2028-01-31T00:00:00Z",
      "2028-02-29T00:00:00Z",
    ]);
  });

  it.each(["", " ", "2.5", 0, -1, "abc"])("rejects invalid target totals (%s)", (target) => {
    expect(() => plan([expense(1, 6), expense(3, 6)], target)).toThrow();
  });

  it("rejects a target below the currently edited installment number", () => {
    expect(() => plan([expense(1, 6), expense(3, 6)], 2)).toThrow(/parcela atual/i);
  });

  it("rejects a missing series group", () => {
    const missingGroup = expense(1, 6, { cr6ca_group_id: undefined });
    expect(() => plan([missingGroup], 8, missingGroup)).toThrow(/grupo/i);
  });

  it("rejects duplicate installment numbers", () => {
    expect(() => plan([expense(1, 6), expense(3, 6), expense(3, 6, { cr6ca_expenseid: "duplicate" })], 8)).toThrow(/duplicados/i);
  });

  it("rejects conflicting totals and records above the declared total", () => {
    expect(() => plan([expense(1, 6), expense(3, 5)], 8)).toThrow(/inconsistentes/i);
    expect(() => plan([expense(1, 6), expense(7, 6)], 8, expense(1, 6))).toThrow(/inconsistentes/i);
  });

  it("rejects an open expense that is absent from the active series", () => {
    expect(() => plan([expense(1, 6)], 8)).toThrow(/despesa aberta/i);
  });

  it("rejects a non-installment record or a series containing another group", () => {
    const nonInstallment = expense(1, 6, { cr6ca_expense_type: ExpenseType.Variavel });
    expect(() => plan([nonInstallment], 8, nonInstallment)).toThrow(/não é parcelada/i);
    expect(() => plan([expense(1, 6), expense(3, 6, { cr6ca_group_id: "other-group" })], 8)).toThrow(/grupo/i);
  });
});

describe("expense series adjustment executor", () => {
  it("uses the full paginated series and assigns stable primary keys to creates", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 8);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);

    await executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: { cr6ca_name: "Edited shop" },
    }, harness.dependencies);

    const created = [...harness.rows.values()]
      .filter((row) => row.cr6ca_installment_number! > 6)
      .sort((a, b) => a.cr6ca_installment_number! - b.cr6ca_installment_number!);
    expect(created).toHaveLength(2);
    expect(created.every((row) => /^[0-9a-f-]{36}$/i.test(row.cr6ca_expenseid))).toBe(true);
    expect(harness.writes.filter((write) => write.type === "create").every((write) => write.id)).toBe(true);
    expect(harness.rows.get("expense-1")?.cr6ca_total_installments).toBe(8);
    expect(harness.rows.get("expense-3")?.cr6ca_name).toBe("Edited shop");
    expect(harness.memory.size).toBe(0);
    expect(harness.reads.every((read) => !read.select?.includes("cr6ca_notes"))).toBe(true);
  });

  it("stores the pending operation before the first write and refuses storage failure", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 8);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    harness.dependencies.storage.setItem = () => { throw new Error("Storage quota exceeded"); };

    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).rejects.toThrow(/progresso local/i);
    expect(harness.writes).toEqual([]);
  });

  it("fails closed when Web Locks are unavailable", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    harness.dependencies.locks.request = async () => { throw new Error("Web Locks unavailable"); };

    await expect(previewExpenseSeriesAdjustment(seriesInput(initial, 8), harness.dependencies))
      .rejects.toThrow(/lock/i);
    expect(harness.writes).toEqual([]);
  });

  it("uses the same exclusive lock and rejects ordinary edits while a recovery plan is pending", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    harness.dependencies.service.create = async () => ({
      success: false,
      data: undefined as never,
      error: new Error("Offline"),
    });
    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).rejects.toThrow();
    const edit = vi.fn(async () => "saved");

    await expect(withExpenseSeriesEditLock(
      groupId,
      "expense-3",
      6,
      3,
      async () => edit(),
      harness.dependencies,
    )).rejects.toThrow(/pendente/i);
    expect(edit).not.toHaveBeenCalled();
  });

  it("recovers a create whose response was lost by verifying its deterministic ID", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    const create = harness.dependencies.service.create;
    let lost = true;
    harness.dependencies.service.create = async (payload) => {
      const result = await create(payload);
      if (lost) {
        lost = false;
        throw new Error("Response lost after create");
      }
      return result;
    };

    const result = await executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies);

    expect(result.status).toBe("complete");
    expect([...harness.rows.values()].filter((row) => row.cr6ca_installment_number === 7)).toHaveLength(1);
    expect(harness.writes.filter((write) => write.type === "create")).toHaveLength(1);
  });

  it("reconciles an update applied before a lost response and retries only known work", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 8);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    const update = harness.dependencies.service.update;
    let lost = true;
    harness.dependencies.service.update = async (id, changes) => {
      const result = await update(id, changes);
      if (lost) {
        lost = false;
        throw new Error("Response lost after update");
      }
      return result;
    };

    const result = await executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies);
    expect(result.status).toBe("complete");
    await expect(resumeExpenseSeriesAdjustment(groupId, harness.dependencies)).rejects.toThrow(/ajuste pendente/i);
    expect([...harness.rows.values()].filter((row) => row.cr6ca_installment_number! > 6)).toHaveLength(2);
    expect([...harness.rows.values()].filter((row) => row.cr6ca_total_installments !== 8)).toHaveLength(0);
  });

  it("does not mistake records from another group for this operation", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    const getAll = harness.dependencies.service.getAll;
    harness.dependencies.service.getAll = async (options) => ({
      success: true,
      data: [
        ...(await getAll(options)).data,
        expense(7, 6, { cr6ca_group_id: "unrelated-series" }),
      ],
    });

    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).rejects.toThrow(/grupo|operação pendente/i);
    expect(harness.writes).toEqual([]);
  });

  it("reconciles an un-applied create failure using only the durable confirmed plan", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    const create = harness.dependencies.service.create;
    let first = true;
    harness.dependencies.service.create = async (payload) => {
      if (first) {
        first = false;
        return { success: false, data: undefined as never, error: new Error("Rejected before application") };
      }
      return create(payload);
    };

    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).rejects.toThrow(/preservada para retomada/i);
    expect(await getPendingExpenseSeriesAdjustment(groupId, harness.dependencies)).toMatchObject({
      groupId,
      targetTotal: 7,
    });

    harness.dependencies.service.create = create;
    expect((await resumeExpenseSeriesAdjustment(groupId, harness.dependencies)).status).toBe("complete");
    expect([...harness.rows.values()].filter((row) => row.cr6ca_installment_number === 7)).toHaveLength(1);
  });

  it("stops a retry when persisted rows no longer match the recorded operation", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    const create = harness.dependencies.service.create;
    harness.dependencies.service.create = async () => ({
      success: false,
      data: undefined as never,
      error: new Error("Offline"),
    });

    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).rejects.toThrow();
    harness.rows.set("expense-1", { ...harness.rows.get("expense-1")!, cr6ca_amount: 999 });
    harness.dependencies.service.create = create;

    await expect(resumeExpenseSeriesAdjustment(groupId, harness.dependencies))
      .rejects.toThrow(/mudou fora|alterada fora/i);
    expect(harness.rows.get("expense-1")?.cr6ca_total_installments).toBe(6);
  });

  it("fails closed when the deterministic ID collides with an inactive unrelated record", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    harness.dependencies.service.create = async (payload) => {
      const id = String((payload as Record<string, unknown>).cr6ca_expenseid);
      harness.rows.set(id, expense(7, 7, {
        cr6ca_expenseid: id,
        cr6ca_group_id: "unrelated",
        statecode: 1,
      }));
      return { success: false, data: undefined as never, error: new Error("Duplicate primary key") };
    };

    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).rejects.toThrow(/pertence a outro registro|dados diferentes/i);
    expect(await getPendingExpenseSeriesAdjustment(groupId, harness.dependencies)).not.toBeNull();
    expect(harness.rows.get("expense-1")?.cr6ca_total_installments).toBe(6);
  });

  it("revalidates every series field after confirmation and makes no writes for a stale plan", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 8);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    harness.rows.set("expense-2", {
      ...harness.rows.get("expense-2")!,
      cr6ca_amount: 999,
    });

    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).rejects.toThrow(/mudou desde a confirmação/i);
    expect(harness.writes).toEqual([]);
  });

  it("fails closed on a repeated pagination token", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    harness.dependencies.service.getAll = async () => ({
      success: true,
      data: initial,
      skipToken: "repeated",
    });

    await expect(previewExpenseSeriesAdjustment(seriesInput(initial, 8), harness.dependencies))
      .rejects.toThrow(/token.*repetido/i);
    expect(harness.writes).toEqual([]);
  });

  it("keeps local recovery scoped to its group and fingerprints instead of snapshotting history", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    harness.dependencies.service.create = async () => ({
      success: false,
      data: undefined as never,
      error: new Error("Offline"),
    });
    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).rejects.toThrow();

    const key = `${EXPENSE_SERIES_PENDING_STORAGE_PREFIX}${groupId}`;
    const stored = harness.memory.get(key);
    expect(stored).toBeTruthy();
    expect(stored).not.toContain("Shop 1");
    expect(stored).not.toContain("Description 1");
    expect(stored).not.toContain("cr6ca_notes");
    expect(harness.memory.has(`${EXPENSE_SERIES_PENDING_STORAGE_PREFIX}other-series`)).toBe(false);
  });

  it("does not include notes in the series read or confirmation fingerprint", async () => {
    const initial = Array.from({ length: 6 }, (_, index) =>
      expense(index + 1, 6, { cr6ca_notes: `Private note ${index + 1}` }),
    );
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    expect(harness.reads.every((read) => !read.select?.includes("cr6ca_notes"))).toBe(true);
    harness.rows.set("expense-1", {
      ...harness.rows.get("expense-1")!,
      cr6ca_notes: "Changed after confirmation",
    });

    await expect(executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies)).resolves.toMatchObject({ status: "complete" });
    const stored = [...harness.memory.values()].join("");
    expect(stored).not.toContain("Private note");
    expect(stored).not.toContain("Changed after confirmation");
  });

  it("serializes concurrent executions in this origin and rejects the second stale confirmation", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 8);
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    const request = {
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    };

    const results = await Promise.allSettled([
      executeExpenseSeriesAdjustment(request, harness.dependencies),
      executeExpenseSeriesAdjustment(request, harness.dependencies),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect([...harness.rows.values()].filter((row) => row.cr6ca_installment_number! > 6)).toHaveLength(2);
  });

  it("preserves amount-only propagation to future existing installments", async () => {
    const initial = Array.from({ length: 6 }, (_, index) => expense(index + 1, 6));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 7);
    input.newInstallmentFields.cr6ca_amount = 99;
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);

    await executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: { cr6ca_amount: 99 },
    }, harness.dependencies);

    expect(harness.rows.get("expense-1")?.cr6ca_amount).toBe(10);
    expect(harness.rows.get("expense-2")?.cr6ca_amount).toBe(20);
    expect(harness.rows.get("expense-3")?.cr6ca_amount).toBe(99);
    expect(harness.rows.get("expense-4")?.cr6ca_amount).toBe(99);
    expect(harness.rows.get("expense-6")?.cr6ca_amount).toBe(99);
  });

  it("keeps a failed delete pending and resumes without re-deleting an absent row", async () => {
    const initial = Array.from({ length: 8 }, (_, index) => expense(index + 1, 8));
    const harness = createHarness(initial);
    const input = seriesInput(initial, 6, expense(3, 8));
    const preview = await previewExpenseSeriesAdjustment(input, harness.dependencies);
    const remove = harness.dependencies.service.delete;
    let lost = true;
    harness.dependencies.service.delete = async (id) => {
      await remove(id);
      if (lost) {
        lost = false;
        throw new Error("Response lost after delete");
      }
    };

    const result = await executeExpenseSeriesAdjustment({
      input,
      confirmedPlan: preview,
      currentUpdatePayload: {},
    }, harness.dependencies);
    expect(result.status).toBe("complete");
    expect(harness.writes.filter((write) => write.type === "delete" && write.id === "expense-7")).toHaveLength(1);
    expect([...harness.rows.values()].every((row) => row.cr6ca_installment_number! <= 6)).toBe(true);
  });
});
