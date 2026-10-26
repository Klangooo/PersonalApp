import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getBestFiisMonths, type BestFiisMonth, type BestFiisSnapshot } from "@/lib/best-fiis-helpers";

interface Props {
  currentMonth: string;
  lists: BestFiisMonth[];
  snapshot: BestFiisSnapshot | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSave: (month: string, tickers: readonly string[]) => Promise<void>;
}

function monthLabel(month: string) {
  const [year, value] = month.split("-");
  return `${value}/${year}`;
}

function MonthlyEditor({
  month,
  tickers,
  busy,
  onTickersChange,
  onBusyChange,
  onSave,
  onSaved,
}: {
  month: string;
  tickers: string[];
  busy: boolean;
  onTickersChange: (tickers: string[]) => void;
  onBusyChange: (busy: boolean) => void;
  onSave: Props["onSave"];
  onSaved: (month: string, tickers: string[]) => void;
}) {
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    onBusyChange(true);
    setError(null);
    try {
      await onSave(month, tickers);
      onSaved(month, tickers);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Erro ao salvar a seleção de FIIs.");
    } finally {
      inFlight.current = false;
      onBusyChange(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" aria-label={`Seleção de FIIs de ${monthLabel(month)}`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tickers.map((ticker, index) => (
          <div key={index} className="space-y-1">
            <Label htmlFor={`best-fii-${index}`}>FII {index + 1}</Label>
            <Input
              id={`best-fii-${index}`}
              value={ticker}
              placeholder={index === 0 ? "HGLG11.SA" : "Ticker .SA"}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              disabled={busy}
              className="font-mono uppercase"
              onChange={(event) => {
                onTickersChange(tickers.map((value, i) => i === index ? event.target.value : value));
                setError(null);
              }}
            />
          </div>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? "Salvando..." : "Salvar seleção"}</Button>
    </form>
  );
}

export function BestFiisPanel({ currentMonth, lists, snapshot, loading, error, onRetry, onSave }: Props) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const months = getBestFiisMonths(currentMonth);
  const month = months.includes(selectedMonth) ? selectedMonth : currentMonth;
  const list = lists.find((item) => item.month === month);
  const monthIsSaved = lists.some((item) => item.month === currentMonth);
  const tickers = drafts[month] ?? list?.tickers ?? Array<string>(7).fill("");

  function handleSave(monthToSave: string, savedTickers: string[]) {
    setDrafts((previous) => ({ ...previous, [monthToSave]: [...savedTickers] }));
    setSaveMessage(`Seleção de ${monthLabel(monthToSave)} salva.`);
    setDialogOpen(false);
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Melhores FIIs</h2>
          <p className="text-sm text-muted-foreground">
            Ranking dos FIIs informados nos últimos quatro meses: {monthLabel(months[0])} a {monthLabel(currentMonth)}.
          </p>
          {!loading && !error && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant={monthIsSaved ? "secondary" : "outline"}>
                {monthIsSaved ? `Seleção de ${monthLabel(currentMonth)} salva` : `Seleção de ${monthLabel(currentMonth)} pendente`}
              </Badge>
              {saveMessage && <span role="status" className="text-sm text-green-700 dark:text-green-400">{saveMessage}</span>}
            </div>
          )}
        </div>
        {!loading && !error && (
          <Button
            onClick={() => {
              setSelectedMonth(currentMonth);
              setDialogOpen(true);
            }}
          >
            {monthIsSaved ? "Editar seleção mensal" : "Informar FIIs do mês"}
          </Button>
        )}
      </div>

      {loading ? <p role="status" className="text-sm text-muted-foreground">Carregando seleções de FIIs...</p> : error ? (
        <div className="space-y-2 rounded-md border border-destructive p-4">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <Button variant="outline" onClick={onRetry}>Tentar novamente</Button>
        </div>
      ) : snapshot && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ranking — até 15 FIIs</CardTitle>
              <p className="text-sm text-muted-foreground">
                {snapshot.referenceMonth ? `Referência: ${monthLabel(snapshot.referenceMonth)}.` : "Nenhuma seleção salva nesta janela."}
                {snapshot.currentMonthPending && " A seleção do mês atual está pendente."}
              </p>
              <p className="text-xs text-muted-foreground">
                Presenças seguidas somam pontos; a primeira ausência zera, as próximas descontam 1. Ao voltar, recomeça em 1. Meses pendentes não alteram os pontos.
              </p>
            </CardHeader>
            <CardContent>
              {snapshot.ranking.length === 0 ? (
                <p className="text-sm text-muted-foreground">Salve uma seleção para começar o ranking.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Posição</TableHead>
                      <TableHead>FII</TableHead>
                      <TableHead>Pontos</TableHead>
                      <TableHead>Aparições</TableHead>
                      <TableHead>Situação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {snapshot.ranking.map((row, index) => (
                      <TableRow key={row.ticker}>
                        <TableCell>{index + 1}</TableCell>
                        <TableCell className="font-mono font-medium">{row.ticker}</TableCell>
                        <TableCell className="font-semibold tabular-nums">{row.points}</TableCell>
                        <TableCell>{row.appearances}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {row.status === "new" ? "Novo" : row.status === "repeated" ? "Repetido" : "Ausente da última lista"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Dialog
            open={dialogOpen}
            onOpenChange={(open) => {
              if (!saving) setDialogOpen(open);
            }}
          >
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Seleção mensal de FIIs</DialogTitle>
                <DialogDescription>
                  Informe 7 tickers diferentes para salvar ou deixe os 7 campos vazios para remover a seleção do mês.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1">
                  <Label htmlFor="best-fiis-month">Mês da seleção</Label>
                  <select
                    id="best-fiis-month"
                    value={month}
                    disabled={saving}
                    onChange={(event) => setSelectedMonth(event.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {[...months].reverse().map((item) => (
                      <option key={item} value={item}>
                        {monthLabel(item)} — {lists.some((saved) => saved.month === item) ? "Salvo" : "Pendente"}
                      </option>
                    ))}
                  </select>
                </div>
                <MonthlyEditor
                  key={month}
                  month={month}
                  tickers={tickers}
                  busy={saving}
                  onTickersChange={(next) => setDrafts((previous) => ({ ...previous, [month]: next }))}
                  onBusyChange={setSaving}
                  onSave={onSave}
                  onSaved={(monthToSave, savedTickers) => {
                    if (savedTickers.every((ticker) => ticker.trim() === "")) {
                      setDrafts((previous) => {
                        const next = { ...previous };
                        delete next[monthToSave];
                        return next;
                      });
                      setSaveMessage(`Seleção de ${monthLabel(monthToSave)} removida.`);
                      setDialogOpen(false);
                      return;
                    }
                    handleSave(monthToSave, savedTickers);
                  }}
                />
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
