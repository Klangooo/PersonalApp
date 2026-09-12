import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DeleteManualAdjustmentDialog } from "@/components/wealth/DeleteManualAdjustmentDialog";
import {
  ManualAdjustmentsTable,
  type ManualAdjustmentRow,
} from "@/components/wealth/ManualAdjustmentsTable";
import { ManualAdjustmentFormDialog } from "@/components/wealth/ManualAdjustmentFormDialog";
import { WealthEvolutionChart } from "@/components/wealth/WealthEvolutionChart";
import { WealthSummaryCards } from "@/components/wealth/WealthSummaryCards";
import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_expenses } from "@/generated/models/Cr6ca_expensesModel";
import type { Cr6ca_goals } from "@/generated/models/Cr6ca_goalsModel";
import type { Cr6ca_incomes } from "@/generated/models/Cr6ca_incomesModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import type { Cr6ca_rf_contributions } from "@/generated/models/Cr6ca_rf_contributionsModel";
import type { Cr6ca_wealthadjustments } from "@/generated/models/Cr6ca_wealthadjustmentsModel";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_expensesService } from "@/generated/services/Cr6ca_expensesService";
import { Cr6ca_goalsService } from "@/generated/services/Cr6ca_goalsService";
import { Cr6ca_incomesService } from "@/generated/services/Cr6ca_incomesService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { Cr6ca_rf_contributionsService } from "@/generated/services/Cr6ca_rf_contributionsService";
import { Cr6ca_wealthadjustmentsService } from "@/generated/services/Cr6ca_wealthadjustmentsService";
import {
  buildTransactionalCutoffFilter,
  buildWealthAdjustmentsFilter,
  computeAccumulatedWealth,
  computeMonthlyWealthEvolution,
  WealthAdjustmentDirection,
} from "@/lib/accumulated-wealth-helpers";
import { AssetType, assetTypeLabel, calcRfAssetSummary } from "@/lib/portfolio-helpers";

const INCOME_SELECT = ["cr6ca_incomeid", "cr6ca_amount", "cr6ca_income_date", "cr6ca_source"];
const EXPENSE_SELECT = ["cr6ca_expenseid", "cr6ca_amount", "cr6ca_expense_date"];
const ASSET_SELECT = ["cr6ca_assetid", "cr6ca_type", "cr6ca_name", "cr6ca_ticker"];
const POSITION_SELECT = [
  "cr6ca_positionid",
  "cr6ca_quantity",
  "cr6ca_average_price",
  "cr6ca_current_price",
  "_cr6ca_asset_value",
];
const RF_SELECT = ["cr6ca_rf_contributionid", "cr6ca_principal", "cr6ca_current_value", "_cr6ca_asset_value"];
const GOAL_SELECT = [
  "cr6ca_goalid",
  "cr6ca_name",
  "cr6ca_current_amount",
  "cr6ca_target_amount",
  "cr6ca_status",
];
const ADJUSTMENT_SELECT = [
  "cr6ca_wealthadjustmentid",
  "cr6ca_name",
  "cr6ca_amount",
  "cr6ca_direction",
  "cr6ca_effective_date",
  "cr6ca_notes",
];

export default function AccumulatedWealthPage() {
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [incomes, setIncomes] = useState<Cr6ca_incomes[]>([]);
  const [expenses, setExpenses] = useState<Cr6ca_expenses[]>([]);
  const [assets, setAssets] = useState<Cr6ca_assets[]>([]);
  const [positions, setPositions] = useState<Cr6ca_positions[]>([]);
  const [rfContributions, setRfContributions] = useState<Cr6ca_rf_contributions[]>([]);
  const [goals, setGoals] = useState<Cr6ca_goals[]>([]);
  const [manualAdjustments, setManualAdjustments] = useState<Cr6ca_wealthadjustments[]>([]);

  const [errorsBySource, setErrorsBySource] = useState<string[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAdjustment, setEditingAdjustment] = useState<Cr6ca_wealthadjustments | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingAdjustment, setDeletingAdjustment] = useState<Cr6ca_wealthadjustments | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [incomesRes, expensesRes, assetsRes, positionsRes, rfRes, goalsRes, adjustmentsRes] =
        await Promise.all([
          Cr6ca_incomesService.getAll({
            filter: `statecode eq 0 and ${buildTransactionalCutoffFilter("cr6ca_income_date")}`,
            select: INCOME_SELECT,
            orderBy: ["cr6ca_income_date desc"],
          }),
          Cr6ca_expensesService.getAll({
            filter: `statecode eq 0 and ${buildTransactionalCutoffFilter("cr6ca_expense_date")}`,
            select: EXPENSE_SELECT,
            orderBy: ["cr6ca_expense_date desc"],
          }),
          Cr6ca_assetsService.getAll({
            filter: "statecode eq 0",
            select: ASSET_SELECT,
          }),
          Cr6ca_positionsService.getAll({
            filter: "statecode eq 0",
            select: POSITION_SELECT,
          }),
          Cr6ca_rf_contributionsService.getAll({
            filter: "statecode eq 0",
            select: RF_SELECT,
          }),
          Cr6ca_goalsService.getAll({
            filter: "statecode eq 0",
            select: GOAL_SELECT,
          }),
          Cr6ca_wealthadjustmentsService.getAll({
            filter: buildWealthAdjustmentsFilter(),
            select: ADJUSTMENT_SELECT,
            orderBy: ["cr6ca_effective_date desc"],
          }),
        ]);

      const sourceErrors: string[] = [];

      if (incomesRes.success) setIncomes(incomesRes.data);
      else sourceErrors.push(incomesRes.error?.message ?? "Erro ao carregar receitas.");

      if (expensesRes.success) setExpenses(expensesRes.data);
      else sourceErrors.push(expensesRes.error?.message ?? "Erro ao carregar despesas.");

      if (assetsRes.success) setAssets(assetsRes.data);
      else sourceErrors.push(assetsRes.error?.message ?? "Erro ao carregar ativos.");

      if (positionsRes.success) setPositions(positionsRes.data);
      else sourceErrors.push(positionsRes.error?.message ?? "Erro ao carregar posições.");

      if (rfRes.success) setRfContributions(rfRes.data);
      else sourceErrors.push(rfRes.error?.message ?? "Erro ao carregar aportes de renda fixa.");

      if (goalsRes.success) setGoals(goalsRes.data);
      else sourceErrors.push(goalsRes.error?.message ?? "Erro ao carregar metas.");

      if (adjustmentsRes.success) setManualAdjustments(adjustmentsRes.data);
      else sourceErrors.push(adjustmentsRes.error?.message ?? "Erro ao carregar ajustes manuais.");

      setErrorsBySource(sourceErrors);
      setLoading(false);
    }

    load();
  }, [refreshKey]);

  const wealth = useMemo(
    () =>
      computeAccumulatedWealth({
        incomes,
        expenses,
        assets,
        positions,
        rfContributions,
        manualAdjustments,
        goals,
      }),
    [incomes, expenses, assets, positions, rfContributions, manualAdjustments, goals]
  );

  const evolutionPoints = useMemo(
    () =>
      computeMonthlyWealthEvolution({
        incomes,
        expenses,
        assets,
        positions,
        rfContributions,
        manualAdjustments,
        goals,
      }),
    [incomes, expenses, assets, positions, rfContributions, manualAdjustments, goals]
  );

  const adjustmentRows: ManualAdjustmentRow[] = manualAdjustments.map((adjustment) => ({
    id: adjustment.cr6ca_wealthadjustmentid,
    name: adjustment.cr6ca_name ?? "",
    amount: adjustment.cr6ca_amount ?? 0,
    direction:
      (adjustment.cr6ca_direction as unknown as number) === WealthAdjustmentDirection.Output
        ? "output"
        : "input",
    effectiveDate: adjustment.cr6ca_effective_date,
  }));

  const goalRows: ManualAdjustmentRow[] = goals.map((goal) => ({
    id: `goal-${goal.cr6ca_goalid}`,
    name: `${goal.cr6ca_name || "Meta"} (Meta)`,
    amount: goal.cr6ca_current_amount ?? 0,
    direction: "goal",
    effectiveDate: undefined,
  }));

  const investmentRows: ManualAdjustmentRow[] = assets.map((asset) => {
    const assetType = (asset.cr6ca_type as unknown as number) ?? -1;

    let currentValue = 0;
    if (assetType === AssetType.RendaFixa) {
      const contributions = rfContributions
        .filter((row) => row._cr6ca_asset_value === asset.cr6ca_assetid)
        .map((row) => ({
          principal: row.cr6ca_principal ?? 0,
          currentValue: row.cr6ca_current_value ?? undefined,
        }));
      currentValue = calcRfAssetSummary(contributions).totalCurrentValue;
    } else {
      const position = positions.find((row) => row._cr6ca_asset_value === asset.cr6ca_assetid);
      const quantity = position?.cr6ca_quantity ?? 0;
      const averagePrice = position?.cr6ca_average_price ?? 0;
      const currentPrice = position?.cr6ca_current_price ?? averagePrice;
      currentValue = quantity * currentPrice;
    }

    const baseName = asset.cr6ca_name || asset.cr6ca_ticker || asset.cr6ca_assetid;
    return {
      id: `investment-${asset.cr6ca_assetid}`,
      name: `${baseName} (${assetTypeLabel(assetType)})`,
      amount: currentValue,
      direction: "investment",
      effectiveDate: undefined,
    };
  });

  const rows: ManualAdjustmentRow[] = [...investmentRows, ...goalRows, ...adjustmentRows];

  function handleNewAdjustment() {
    setEditingAdjustment(null);
    setFormOpen(true);
  }

  function handleEditAdjustment(row: ManualAdjustmentRow) {
    const adjustment = manualAdjustments.find(
      (item) => item.cr6ca_wealthadjustmentid === row.id
    );
    if (!adjustment) return;
    setEditingAdjustment(adjustment);
    setFormOpen(true);
  }

  function handleDeleteAdjustment(row: ManualAdjustmentRow) {
    const adjustment = manualAdjustments.find(
      (item) => item.cr6ca_wealthadjustmentid === row.id
    );
    if (!adjustment) return;
    setDeletingAdjustment(adjustment);
    setDeleteOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Patrimônio Acumulado</h1>
        <Button onClick={handleNewAdjustment}>Novo ajuste manual</Button>
      </div>

      <WealthSummaryCards
        total={wealth.totalAccumulated}
        breakdown={wealth.breakdown}
        hasCalculationError={errorsBySource.length > 0}
      />

      {errorsBySource.length > 0 ? (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="space-y-2 p-4">
            <p className="text-sm font-medium text-red-700">
              Algumas origens falharam no carregamento:
            </p>
            <ul className="list-disc pl-5 text-sm text-red-600">
              {errorsBySource.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <WealthEvolutionChart points={evolutionPoints} loading={loading} />

      <ManualAdjustmentsTable
        rows={rows}
        loading={loading}
        onEdit={handleEditAdjustment}
        onDelete={handleDeleteAdjustment}
      />

      <ManualAdjustmentFormDialog
        key={`${formOpen ? "open" : "closed"}-${editingAdjustment?.cr6ca_wealthadjustmentid ?? "new"}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        adjustment={editingAdjustment}
        onSaved={() => setRefreshKey((value) => value + 1)}
      />

      <DeleteManualAdjustmentDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        adjustment={deletingAdjustment}
        onDeleted={() => setRefreshKey((value) => value + 1)}
      />
    </div>
  );
}

