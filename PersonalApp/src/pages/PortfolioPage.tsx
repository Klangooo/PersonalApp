import { useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Cr6ca_assets } from "@/generated/models/Cr6ca_assetsModel";
import type { Cr6ca_positions } from "@/generated/models/Cr6ca_positionsModel";
import { Cr6ca_assetsService } from "@/generated/services/Cr6ca_assetsService";
import { Cr6ca_positionsService } from "@/generated/services/Cr6ca_positionsService";
import { AssetFormDialog } from "@/components/portfolio/AssetFormDialog";
import { PositionFormDialog } from "@/components/portfolio/PositionFormDialog";
import { assetTypeColor, assetTypeLabel } from "@/lib/portfolio-helpers";
import { formatBRL, formatDateBR } from "@/lib/utils";

ChartJS.register(ArcElement, Tooltip, Legend);

const ASSET_SELECT = [
  "cr6ca_assetid",
  "cr6ca_ticker",
  "cr6ca_name",
  "cr6ca_type",
  "cr6ca_target_allocation",
];

const POSITION_SELECT = [
  "cr6ca_positionid",
  "cr6ca_name",
  "cr6ca_quantity",
  "cr6ca_average_price",
  "cr6ca_current_price",
  "cr6ca_last_updated",
  "cr6ca_notes",
  "_cr6ca_asset_value",
];

export default function PortfolioPage() {
  const [assets, setAssets] = useState<Cr6ca_assets[]>([]);
  const [positions, setPositions] = useState<Cr6ca_positions[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [assetDialogOpen, setAssetDialogOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Cr6ca_assets | null>(null);
  const [positionDialogOpen, setPositionDialogOpen] = useState(false);
  const [editingPosition, setEditingPosition] =
    useState<Cr6ca_positions | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);

      const [assetsRes, positionsRes] = await Promise.all([
        Cr6ca_assetsService.getAll({
          filter: "statecode eq 0",
          select: ASSET_SELECT,
          orderBy: ["cr6ca_ticker asc"],
        }),
        Cr6ca_positionsService.getAll({
          filter: "statecode eq 0",
          select: POSITION_SELECT,
          orderBy: ["cr6ca_name asc"],
        }),
      ]);

      if (assetsRes.success) setAssets(assetsRes.data);
      if (positionsRes.success) setPositions(positionsRes.data);

      if (!assetsRes.success) {
        setError(assetsRes.error?.message ?? "Erro ao carregar ativos.");
      } else if (!positionsRes.success) {
        setError(
          positionsRes.error?.message ?? "Erro ao carregar posições."
        );
      }

      setLoading(false);
    }
    load();
  }, [refreshKey]);

  // KPIs
  const totalInvested = positions.reduce(
    (acc, p) =>
      acc + (p.cr6ca_quantity ?? 0) * (p.cr6ca_average_price ?? 0),
    0
  );
  const valorAtual = positions.reduce(
    (acc, p) =>
      acc +
      (p.cr6ca_quantity ?? 0) *
        (p.cr6ca_current_price ?? p.cr6ca_average_price ?? 0),
    0
  );
  const lucro = valorAtual - totalInvested;
  const lucroPercent =
    totalInvested > 0 ? (lucro / totalInvested) * 100 : 0;

  // Doughnut chart — group positions by asset type
  const assetMap = new Map(assets.map((a) => [a.cr6ca_assetid, a]));
  const chartGrouped = new Map<number, number>();
  positions.forEach((p) => {
    const asset = assetMap.get(p._cr6ca_asset_value ?? "");
    const type = (asset?.cr6ca_type as unknown as number) ?? -1;
    const value =
      (p.cr6ca_quantity ?? 0) *
      (p.cr6ca_current_price ?? p.cr6ca_average_price ?? 0);
    chartGrouped.set(type, (chartGrouped.get(type) ?? 0) + value);
  });

  const chartLabels = Array.from(chartGrouped.keys()).map((t) =>
    assetTypeLabel(t)
  );
  const chartValues = Array.from(chartGrouped.values());
  const chartColors = Array.from(chartGrouped.keys()).map((t) =>
    assetTypeColor(t)
  );

  const chartData = {
    labels: chartLabels,
    datasets: [
      {
        data: chartValues,
        backgroundColor: chartColors,
        borderWidth: 1,
      },
    ],
  };

  function handleNewAsset() {
    setEditingAsset(null);
    setAssetDialogOpen(true);
  }
  function handleEditAsset(a: Cr6ca_assets) {
    setEditingAsset(a);
    setAssetDialogOpen(true);
  }
  async function handleDeleteAsset(a: Cr6ca_assets) {
    if (!window.confirm(`Excluir "${a.cr6ca_name}"?`)) return;
    await Cr6ca_assetsService.delete(a.cr6ca_assetid);
    setRefreshKey((k) => k + 1);
  }

  function handleNewPosition() {
    setEditingPosition(null);
    setPositionDialogOpen(true);
  }
  function handleEditPosition(p: Cr6ca_positions) {
    setEditingPosition(p);
    setPositionDialogOpen(true);
  }
  async function handleDeletePosition(p: Cr6ca_positions) {
    if (!window.confirm(`Excluir "${p.cr6ca_name}"?`)) return;
    await Cr6ca_positionsService.delete(p.cr6ca_positionid);
    setRefreshKey((k) => k + 1);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Carteira de Investimentos</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Investido
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(totalInvested)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Valor Atual
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatBRL(valorAtual)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Lucro / Prejuízo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className={`text-2xl font-bold ${
                lucro >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {formatBRL(lucro)}
            </p>
            <p
              className={`text-sm ${
                lucro >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {lucro >= 0 ? "+" : ""}
              {lucroPercent.toFixed(2)}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Alocação por Tipo
            </CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center">
            {chartValues.length > 0 ? (
              <div className="h-32 w-32">
                <Doughnut
                  data={chartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                  }}
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Sem dados</p>
            )}
          </CardContent>
        </Card>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {/* Tabs */}
      <Tabs defaultValue="positions">
        <TabsList>
          <TabsTrigger value="positions">Posições</TabsTrigger>
          <TabsTrigger value="assets">Ativos</TabsTrigger>
        </TabsList>

        {/* TAB: Posições */}
        <TabsContent value="positions" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={handleNewPosition}>Nova Posição</Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ativo</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Qtd</TableHead>
                    <TableHead className="text-right">Preço Médio</TableHead>
                    <TableHead className="text-right">Preço Atual</TableHead>
                    <TableHead className="text-right">Valor Atual</TableHead>
                    <TableHead className="text-right">L/P</TableHead>
                    <TableHead>Última Atualiz.</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Carregando...
                      </TableCell>
                    </TableRow>
                  ) : positions.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Nenhuma posição encontrada.
                      </TableCell>
                    </TableRow>
                  ) : (
                    positions.map((p) => {
                      const asset = assetMap.get(p._cr6ca_asset_value ?? "");
                      const assetType = asset?.cr6ca_type as unknown as
                        | number
                        | undefined;
                      const qty = p.cr6ca_quantity ?? 0;
                      const avgPrice = p.cr6ca_average_price ?? 0;
                      const curPrice = p.cr6ca_current_price ?? avgPrice;
                      const valorPos = qty * curPrice;
                      const investido = qty * avgPrice;
                      const lpVal = valorPos - investido;
                      const lpPct =
                        investido > 0 ? (lpVal / investido) * 100 : 0;

                      return (
                        <TableRow key={p.cr6ca_positionid}>
                          <TableCell>
                            <div>
                              <p className="font-medium">
                                {asset?.cr6ca_ticker ?? "—"}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {asset?.cr6ca_name ?? ""}
                              </p>
                            </div>
                          </TableCell>

                          <TableCell>
                            <span
                              className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium text-white"
                              style={{
                                backgroundColor: assetTypeColor(assetType),
                              }}
                            >
                              {assetTypeLabel(assetType)}
                            </span>
                          </TableCell>

                          <TableCell className="text-right">{qty}</TableCell>
                          <TableCell className="text-right">
                            {formatBRL(avgPrice)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatBRL(curPrice)}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatBRL(valorPos)}
                          </TableCell>
                          <TableCell
                            className={`text-right ${
                              lpVal >= 0 ? "text-green-600" : "text-red-600"
                            }`}
                          >
                            <div>{formatBRL(lpVal)}</div>
                            <div className="text-xs">
                              {lpVal >= 0 ? "+" : ""}
                              {lpPct.toFixed(2)}%
                            </div>
                          </TableCell>
                          <TableCell>
                            {p.cr6ca_last_updated
                              ? formatDateBR(p.cr6ca_last_updated)
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditPosition(p)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeletePosition(p)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB: Ativos */}
        <TabsContent value="assets" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={handleNewAsset}>Novo Ativo</Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticker</TableHead>
                    <TableHead>Nome</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Aloc. Alvo %</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Carregando...
                      </TableCell>
                    </TableRow>
                  ) : assets.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-8 text-center text-muted-foreground"
                      >
                        Nenhum ativo cadastrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    assets.map((a) => {
                      const aType = a.cr6ca_type as unknown as
                        | number
                        | undefined;
                      return (
                        <TableRow key={a.cr6ca_assetid}>
                          <TableCell className="font-mono font-medium">
                            {a.cr6ca_ticker ?? "—"}
                          </TableCell>
                          <TableCell>{a.cr6ca_name ?? "—"}</TableCell>
                          <TableCell>
                            <span
                              className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium text-white"
                              style={{
                                backgroundColor: assetTypeColor(aType),
                              }}
                            >
                              {assetTypeLabel(aType)}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            {a.cr6ca_target_allocation != null
                              ? `${a.cr6ca_target_allocation}%`
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditAsset(a)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteAsset(a)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AssetFormDialog
        open={assetDialogOpen}
        onOpenChange={setAssetDialogOpen}
        asset={editingAsset}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />
      <PositionFormDialog
        open={positionDialogOpen}
        onOpenChange={setPositionDialogOpen}
        position={editingPosition}
        assets={assets}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
