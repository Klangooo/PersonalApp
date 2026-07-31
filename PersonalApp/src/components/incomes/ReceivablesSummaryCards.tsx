import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ReceivableInstallment } from "@/lib/receivable-helpers";
import {
  calculateReceivableAgreementSummary,
  groupInstallmentsByAgreement,
} from "@/lib/receivable-helpers";
import { formatBRL } from "@/lib/utils";

export type ReceivableInstallmentRow = ReceivableInstallment & {
  debtorName: string;
  description: string;
};

interface ReceivablesSummaryCardsProps {
  installments: readonly ReceivableInstallmentRow[];
  referenceDate?: string | Date;
}

export function ReceivablesSummaryCards({
  installments,
  referenceDate = new Date(),
}: ReceivablesSummaryCardsProps) {
  const groupedByAgreement = groupInstallmentsByAgreement(installments);

  let pendingAmount = 0;
  let openInstallments = 0;
  let overdueInstallments = 0;
  let agreementsInProgress = 0;

  for (const agreementInstallments of groupedByAgreement.values()) {
    const agreementSummary = calculateReceivableAgreementSummary(
      agreementInstallments,
      referenceDate
    );

    pendingAmount += agreementSummary.pendingAmount;
    openInstallments += agreementSummary.remainingInstallments;
    overdueInstallments += agreementSummary.overdueCount;

    if (agreementSummary.remainingInstallments > 0) {
      agreementsInProgress += 1;
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Valor pendente
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{formatBRL(pendingAmount)}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Parcelas em aberto
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{openInstallments}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Parcelas vencidas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{overdueInstallments}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Acordos em andamento
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold">{agreementsInProgress}</p>
        </CardContent>
      </Card>
    </div>
  );
}
