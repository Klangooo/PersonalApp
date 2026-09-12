import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import type { ChartOptions } from "chart.js";
import { Line } from "react-chartjs-2";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthlyWealthPoint } from "@/lib/accumulated-wealth-helpers";
import { formatBRL } from "@/lib/utils";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface WealthEvolutionChartProps {
  points: readonly MonthlyWealthPoint[];
  loading?: boolean;
}

export function WealthEvolutionChart({
  points,
  loading = false,
}: WealthEvolutionChartProps) {
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">Evolução do Patrimônio</CardTitle>
        </CardHeader>
        <CardContent className="flex h-72 items-center justify-center text-sm text-muted-foreground">
          Carregando evolução patrimonial...
        </CardContent>
      </Card>
    );
  }

  if (points.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">Evolução do Patrimônio</CardTitle>
        </CardHeader>
        <CardContent className="flex h-72 items-center justify-center text-sm text-muted-foreground">
          Nenhum dado de evolução patrimonial disponível.
        </CardContent>
      </Card>
    );
  }

  const labels = points.map((p) => p.label);
  const dataValues = points.map((p) => p.totalWealth);

  const chartData = {
    labels,
    datasets: [
      {
        label: "Patrimônio Total",
        data: dataValues,
        borderColor: "rgb(59, 130, 246)",
        backgroundColor: "rgba(59, 130, 246, 0.1)",
        fill: true,
        tension: 0.3,
        pointBackgroundColor: "rgb(59, 130, 246)",
        pointBorderColor: "#fff",
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
      },
    ],
  };

  const chartOptions: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const raw = context.parsed.y;
            return ` Patrimônio: ${formatBRL(raw ?? 0)}`;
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
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Evolução do Patrimônio</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-72 w-full">
          <Line data={chartData} options={chartOptions} />
        </div>
      </CardContent>
    </Card>
  );
}
