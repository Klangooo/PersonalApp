import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from "chart.js";
import type { ChartData, ChartOptions } from "chart.js";
import { Line } from "react-chartjs-2";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardTrendPoint, ExpenseForecast } from "@/lib/dashboard-helpers";
import { formatBRL } from "@/lib/utils";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

interface DashboardTrendChartProps {
  points: readonly DashboardTrendPoint[];
  forecast: ExpenseForecast;
  loading?: boolean;
  error?: string;
}

const REAL_SPEND_LABEL = "Gasto real";
const OPEN_REAL_SPEND_LABEL = "Gasto real (em aberto)";
const INCOME_LABEL = "A receber";
const FORECAST_LABEL = "Gasto previsto";

export function DashboardTrendChart({
  points,
  forecast,
  loading = false,
  error,
}: DashboardTrendChartProps) {
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">Tendência — 12 meses</CardTitle>
        </CardHeader>
        <CardContent className="flex h-72 items-center justify-center text-sm text-muted-foreground">
          Carregando tendência mensal...
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">Tendência — 12 meses</CardTitle>
        </CardHeader>
        <CardContent className="flex h-72 items-center justify-center text-sm text-destructive">
          {error}
        </CardContent>
      </Card>
    );
  }

  if (points.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">Tendência — 12 meses</CardTitle>
        </CardHeader>
        <CardContent className="flex h-72 items-center justify-center text-sm text-muted-foreground">
          Nenhum dado de tendência mensal disponível.
        </CardContent>
      </Card>
    );
  }

  const labels = points.map((point) => point.label);
  const lastClosedIndex = points.reduce(
    (lastIndex, point, index) => (point.isClosed ? index : lastIndex),
    -1
  );
  const hasOpenMonthAfterLastClosed = points.some(
    (point, index) => index > lastClosedIndex && !point.isClosed
  );

  const actualClosedData = points.map((point) => (point.isClosed ? point.actualSpend : null));
  const actualOpenData = points.map((point, index) => {
    if (!point.isClosed) return point.actualSpend;
    if (index === lastClosedIndex && hasOpenMonthAfterLastClosed) return point.actualSpend;
    return null;
  });

  const forecastLabel =
    forecast.isReducedBase && forecast.value !== null
      ? `${FORECAST_LABEL} (base: ${forecast.monthsUsed} ${
          forecast.monthsUsed === 1 ? "mês" : "meses"
        })`
      : FORECAST_LABEL;

  const chartData: ChartData<"line", (number | null)[], string> = {
    labels,
    datasets: [
      {
        label: REAL_SPEND_LABEL,
        data: actualClosedData,
        borderColor: "rgb(59, 130, 246)",
        backgroundColor: "rgba(59, 130, 246, 0.1)",
        fill: false,
        tension: 0.3,
        spanGaps: false,
        pointBackgroundColor: "rgb(59, 130, 246)",
        pointBorderColor: "#fff",
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
      {
        label: OPEN_REAL_SPEND_LABEL,
        data: actualOpenData,
        borderColor: "rgb(59, 130, 246)",
        backgroundColor: "rgba(59, 130, 246, 0.1)",
        fill: false,
        tension: 0.3,
        spanGaps: false,
        borderDash: [6, 4],
        pointBackgroundColor: "rgb(59, 130, 246)",
        pointBorderColor: "#fff",
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
      {
        label: INCOME_LABEL,
        data: points.map((point) => point.expectedIncome),
        borderColor: "rgb(34, 197, 94)",
        backgroundColor: "rgba(34, 197, 94, 0.1)",
        fill: false,
        tension: 0.3,
        spanGaps: false,
        pointBackgroundColor: "rgb(34, 197, 94)",
        pointBorderColor: "#fff",
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
      ...(forecast.value !== null
        ? [
            {
              label: forecastLabel,
              data: points.map((point) => point.forecastSpend),
              borderColor: "rgb(245, 158, 11)",
              backgroundColor: "rgba(245, 158, 11, 0.1)",
              fill: false,
              tension: 0.3,
              spanGaps: false,
              borderDash: [6, 4],
              pointBackgroundColor: "rgb(245, 158, 11)",
              pointBorderColor: "#fff",
              pointBorderWidth: 2,
              pointRadius: 5,
              pointHoverRadius: 7,
            },
          ]
        : []),
    ],
  };

  const chartOptions: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: "bottom",
        labels: {
          filter: (legendItem) => legendItem.text !== OPEN_REAL_SPEND_LABEL,
        },
        onClick: (_event, legendItem, legend) => {
          const chart = legend.chart;
          const clickedIndex = legendItem.datasetIndex;
          if (clickedIndex == null) return;

          const linkedIndexes =
            legendItem.text === REAL_SPEND_LABEL
              ? chart.data.datasets
                  .map((dataset, index) => (dataset.label === OPEN_REAL_SPEND_LABEL ? index : -1))
                  .filter((index) => index >= 0)
              : [];

          const nextVisibility = !chart.isDatasetVisible(clickedIndex);
          for (const index of [clickedIndex, ...linkedIndexes]) {
            chart.setDatasetVisibility(index, nextVisibility);
          }
          chart.update();
        },
      },
      tooltip: {
        filter: (tooltipItem) =>
          tooltipItem.dataset.label !== OPEN_REAL_SPEND_LABEL ||
          tooltipItem.dataIndex !== lastClosedIndex,
        callbacks: {
          label: (context) => {
            const label =
              context.dataset.label === OPEN_REAL_SPEND_LABEL
                ? REAL_SPEND_LABEL
                : context.dataset.label ?? "";
            const raw = context.parsed.y;
            return ` ${label}: ${formatBRL(raw ?? 0)}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
      },
      y: {
        grid: {
          color: "rgba(156, 163, 175, 0.15)",
        },
        ticks: {
          callback: (value) => formatBRL(Number(value)),
        },
      },
    },
  };

  return (
    <Card className="min-w-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Tendência — 12 meses</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {forecast.value === null ? (
          <p className="text-sm text-muted-foreground">
            Ainda não há histórico fechado suficiente para calcular a previsão de gastos.
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground lg:hidden">
          Deslize o gráfico para os lados para visualizar os meses.
        </p>
        <div
          className="max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          role="region"
          aria-label="Gráfico de tendência de 12 meses"
          tabIndex={0}
        >
          <div className="relative h-80 w-full min-w-[720px] lg:h-72 lg:min-w-0">
            <Line data={chartData} options={chartOptions} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
