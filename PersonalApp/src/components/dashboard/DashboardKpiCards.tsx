import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn, formatBRL } from "@/lib/utils";

export type CardState<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "empty" }
  | { status: "ready"; data: T };

export interface DashboardKpiCardsProps {
  accumulatedWealth: CardState<{ total: number }>;
  monthBalance: CardState<{ balance: number; incomes: number; expenses: number }>;
  budget: CardState<{ spent: number; allowed: number; percent: number }>;
  totalInvested: CardState<{ total: number }>;
  goals: CardState<{ current: number; target: number; percent: number }>;
}

function LoadingState() {
  return <p className="text-sm text-muted-foreground">Carregando...</p>;
}

function ErrorState({ message }: { message: string }) {
  return <p className="text-sm text-amber-600">{message}</p>;
}

function PositionsEmptyState() {
  return (
    <p className="text-sm text-muted-foreground">
      Sem dados ainda — adicione posições em <span className="font-medium">Portfólio</span>.
    </p>
  );
}

export function DashboardKpiCards({
  accumulatedWealth,
  monthBalance,
  budget,
  totalInvested,
  goals,
}: DashboardKpiCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <Link to="/wealth" className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Card className="h-full transition-colors hover:bg-muted/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Patrimônio total
            </CardTitle>
          </CardHeader>
          <CardContent>
            {accumulatedWealth.status === "loading" ? <LoadingState /> : null}
            {accumulatedWealth.status === "error" ? (
              <ErrorState message={accumulatedWealth.message} />
            ) : null}
            {accumulatedWealth.status === "empty" ? <PositionsEmptyState /> : null}
            {accumulatedWealth.status === "ready" ? (
              <>
                <p
                  className={cn(
                    "text-2xl font-bold",
                    accumulatedWealth.data.total < 0 && "text-red-600"
                  )}
                >
                  {formatBRL(accumulatedWealth.data.total)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Valor atual</p>
              </>
            ) : null}
          </CardContent>
        </Card>
      </Link>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Saldo do mês
          </CardTitle>
        </CardHeader>
        <CardContent>
          {monthBalance.status === "loading" ? <LoadingState /> : null}
          {monthBalance.status === "error" ? <ErrorState message={monthBalance.message} /> : null}
          {monthBalance.status === "empty" ? (
            <p className="text-sm text-muted-foreground">Sem dados ainda.</p>
          ) : null}
          {monthBalance.status === "ready" ? (
            <>
              <p
                className={cn(
                  "text-2xl font-bold",
                  monthBalance.data.balance >= 0 ? "text-green-600" : "text-red-600"
                )}
              >
                {formatBRL(monthBalance.data.balance)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Receitas: {formatBRL(monthBalance.data.incomes)} · Despesas:{" "}
                {formatBRL(monthBalance.data.expenses)}
              </p>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Orçamento usado
          </CardTitle>
        </CardHeader>
        <CardContent>
          {budget.status === "loading" ? <LoadingState /> : null}
          {budget.status === "error" ? <ErrorState message={budget.message} /> : null}
          {budget.status === "empty" ? (
            <p className="text-sm text-muted-foreground">
              Sem dados ainda — configure o orçamento em{" "}
              <span className="font-medium">Orçamento</span>.
            </p>
          ) : null}
          {budget.status === "ready" ? (
            <>
              <p className="text-2xl font-bold">{budget.data.percent.toFixed(0)}%</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatBRL(budget.data.spent)} / {formatBRL(budget.data.allowed)}
              </p>
              <Progress
                value={budget.data.percent}
                className={cn("mt-2 h-2", budget.data.percent >= 90 && "[&>div]:bg-red-500")}
              />
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Total investido
          </CardTitle>
        </CardHeader>
        <CardContent>
          {totalInvested.status === "loading" ? <LoadingState /> : null}
          {totalInvested.status === "error" ? <ErrorState message={totalInvested.message} /> : null}
          {totalInvested.status === "empty" ? <PositionsEmptyState /> : null}
          {totalInvested.status === "ready" ? (
            <>
              <p className="text-2xl font-bold">{formatBRL(totalInvested.data.total)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Valor atual</p>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Progresso das metas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {goals.status === "loading" ? <LoadingState /> : null}
          {goals.status === "error" ? <ErrorState message={goals.message} /> : null}
          {goals.status === "empty" ? (
            <p className="text-sm text-muted-foreground">
              Sem dados ainda — adicione metas em <span className="font-medium">Metas</span>.
            </p>
          ) : null}
          {goals.status === "ready" ? (
            <>
              <p className="text-2xl font-bold">{goals.data.percent.toFixed(0)}%</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatBRL(goals.data.current)} / {formatBRL(goals.data.target)}
              </p>
              <Progress value={goals.data.percent} className="mt-2 h-2" />
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
