import type {
  Cr6ca_assets,
  Cr6ca_assetsBase,
} from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_rf_contributionsBase } from "@/generated/models/Cr6ca_rf_contributionsModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { Cr6ca_rf_contributionsService } from "@/generated/services/Cr6ca_rf_contributionsService";
import {
  AssetType,
  RfIndexer,
  calcPositionSale,
  calcRfWithdrawal,
  getSaoPauloDateKey,
} from "@/lib/portfolio-helpers";
import {
  calculateRfBalanceToDate,
  calculateRfValueForPeriod,
} from "@/lib/quotes-service";

function operationError(
  result: { error?: { message?: string } },
  fallback: string,
): string {
  return result.error?.message ?? fallback;
}

function requireAsset(
  result: Awaited<ReturnType<typeof Cr6ca_assetsService.get>>,
): Cr6ca_assets {
  if (!result.success) {
    throw new Error(operationError(result, "Não foi possível carregar o ativo."));
  }
  if (!result.data) {
    throw new Error("O ativo solicitado não foi encontrado.");
  }
  return result.data;
}

function requirePosition(
  result: Awaited<ReturnType<typeof Cr6ca_positionsService.get>>,
): Cr6ca_positions {
  if (!result.success) {
    throw new Error(operationError(result, "Não foi possível carregar a posição."));
  }
  if (!result.data) {
    throw new Error("A posição solicitada não foi encontrada.");
  }
  return result.data;
}

function requireRfAsset(asset: Cr6ca_assets): void {
  if ((asset.cr6ca_type as unknown as number) !== AssetType.RendaFixa) {
    throw new Error("A operação é válida somente para ativos de renda fixa.");
  }
}

function toIsoDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("Informe uma data de aporte válida.");
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("Informe uma data de aporte válida.");
  }
  return value;
}

function roundMoney(value: number): number {
  return Number(value.toFixed(2));
}

export async function withdrawRf(
  assetId: string,
  amount: number,
): Promise<void> {
  if (!assetId) throw new Error("O ativo de renda fixa não foi informado.");
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("O valor do resgate deve ser positivo.");
  }

  const asset = requireAsset(await Cr6ca_assetsService.get(assetId));
  requireRfAsset(asset);

  const businessDate = getSaoPauloDateKey();
  const calculated = await calculateRfBalanceToDate(asset, businessDate);
  const remainingCost = asset.cr6ca_rf_remaining_cost;
  if (typeof remainingCost !== "number" || !Number.isFinite(remainingCost)) {
    throw new Error("O custo remanescente de renda fixa não é válido.");
  }
  const remaining = calcRfWithdrawal(
    calculated.balance,
    remainingCost,
    amount,
  );

  const changedFields: Partial<Omit<Cr6ca_assetsBase, "cr6ca_assetid">> = {
    cr6ca_rf_balance: remaining.currentValue,
    cr6ca_rf_remaining_cost: remaining.investedValue,
    cr6ca_rf_balance_date: calculated.balanceDate,
  };
  if (
    (asset.cr6ca_rf_indexer as unknown as number) === RfIndexer.IPCA &&
    calculated.rateReference
  ) {
    changedFields.cr6ca_rf_rate_reference = calculated.rateReference;
  }

  const result = await Cr6ca_assetsService.update(assetId, changedFields);
  if (!result.success) {
    throw new Error(operationError(result, "O Dataverse não confirmou o resgate."));
  }
}

export async function addRfContribution(
  assetId: string,
  principal: number,
  contributionDate: string,
): Promise<void> {
  if (!assetId) throw new Error("O ativo de renda fixa não foi informado.");
  if (!Number.isFinite(principal) || principal <= 0) {
    throw new Error("O principal do aporte deve ser positivo.");
  }

  const date = toIsoDate(contributionDate);
  const businessDate = getSaoPauloDateKey();
  if (date > businessDate) {
    throw new Error("A data do aporte não pode ser futura em São Paulo.");
  }

  const asset = requireAsset(await Cr6ca_assetsService.get(assetId));
  requireRfAsset(asset);
  const existingCost = asset.cr6ca_rf_remaining_cost;
  if (
    typeof existingCost !== "number" ||
    !Number.isFinite(existingCost) ||
    existingCost < 0
  ) {
    throw new Error("O custo remanescente de renda fixa não é válido.");
  }

  const calculationOptions = { usePreviousDailyRate: true };
  const calculated = await calculateRfBalanceToDate(
    asset,
    businessDate,
    calculationOptions,
  );
  const contributionValue = await calculateRfValueForPeriod(
    asset,
    principal,
    date,
    businessDate,
    calculationOptions,
  );
  const updatedBalance = roundMoney(calculated.balance + contributionValue);
  const updatedCost = roundMoney(existingCost + principal);

  const contributionPayload = {
    cr6ca_name: `${asset.cr6ca_name ?? "Renda fixa"} — ${date}`,
    cr6ca_principal: principal,
    cr6ca_contribution_date: `${date}T00:00:00Z`,
    "cr6ca_Asset@odata.bind": `/cr6ca_assets(${assetId})`,
  } as unknown as Omit<
    Cr6ca_rf_contributionsBase,
    "cr6ca_rf_contributionid"
  >;
  let createResult: Awaited<
    ReturnType<typeof Cr6ca_rf_contributionsService.create>
  >;
  try {
    createResult = await Cr6ca_rf_contributionsService.create(
      contributionPayload,
    );
  } catch (error) {
    const detail = error instanceof Error ? `: ${error.message}` : "";
    throw new Error(
      `O resultado da criação do aporte é incerto; não houve exclusão nem nova tentativa. Verifique o Dataverse antes de repetir a operação${detail}`,
    );
  }
  if (!createResult.success) {
    throw new Error(
      operationError(createResult, "O Dataverse não confirmou a criação do aporte."),
    );
  }

  const contributionId = createResult.data?.cr6ca_rf_contributionid;
  if (!contributionId) {
    throw new Error(
      "O aporte foi criado, mas o Dataverse não retornou seu ID; a atualização do ativo não foi tentada.",
    );
  }

  const changedFields: Partial<Omit<Cr6ca_assetsBase, "cr6ca_assetid">> = {
    cr6ca_rf_balance: updatedBalance,
    cr6ca_rf_remaining_cost: updatedCost,
    cr6ca_rf_balance_date: calculated.balanceDate,
  };
  if (
    (asset.cr6ca_rf_indexer as unknown as number) === RfIndexer.IPCA &&
    calculated.rateReference
  ) {
    changedFields.cr6ca_rf_rate_reference = calculated.rateReference;
  }

  let updateResult: Awaited<ReturnType<typeof Cr6ca_assetsService.update>>;
  try {
    updateResult = await Cr6ca_assetsService.update(assetId, changedFields);
  } catch (error) {
    const detail = error instanceof Error ? `: ${error.message}` : "";
    throw new Error(
      `O resultado da atualização do ativo é incerto. O aporte ${contributionId} foi mantido; não foi excluído nem repetido${detail}`,
    );
  }

  if (updateResult.success) return;

  const updateError = operationError(
    updateResult,
    "O Dataverse não confirmou a atualização do ativo.",
  );
  try {
    await Cr6ca_rf_contributionsService.delete(contributionId);
  } catch (error) {
    const detail = error instanceof Error ? `: ${error.message}` : "";
    throw new Error(
      `A atualização do ativo falhou (${updateError}) e a compensação também falhou. O aporte ${contributionId} pode permanecer no Dataverse${detail}`,
    );
  }
  throw new Error(
    `A atualização do ativo falhou (${updateError}); o aporte ${contributionId} foi removido como compensação.`,
  );
}

export async function sellPosition(
  positionId: string,
  quantity: number,
  unitPrice: number,
): Promise<void> {
  if (!positionId) throw new Error("A posição não foi informada.");

  const position = requirePosition(await Cr6ca_positionsService.get(positionId));
  const sale = calcPositionSale(
    position.cr6ca_quantity ?? 0,
    quantity,
    unitPrice,
  );
  const result = await Cr6ca_positionsService.update(positionId, {
    cr6ca_quantity: sale.remainingQuantity,
  });
  if (!result.success) {
    throw new Error(operationError(result, "O Dataverse não confirmou a venda."));
  }
}
