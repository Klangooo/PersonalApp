import { Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatBRL, formatDateBR } from "@/lib/utils";

export interface ManualAdjustmentRow {
  id: string;
  name: string;
  amount: number;
  direction: "input" | "output" | "investment" | "goal";
  effectiveDate?: string;
}

interface ManualAdjustmentsTableProps {
  rows: readonly ManualAdjustmentRow[];
  loading?: boolean;
  onEdit: (row: ManualAdjustmentRow) => void;
  onDelete: (row: ManualAdjustmentRow) => void;
}

export function ManualAdjustmentsTable({
  rows,
  loading = false,
  onEdit,
  onDelete,
}: ManualAdjustmentsTableProps) {
  return (
    <Card>
      <CardContent className="p-0">
        <div className="hidden lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Descrição</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Data</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  Carregando ajustes...
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  Nenhum ajuste manual cadastrado.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.name || "—"}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.direction === "input"
                          ? "default"
                          : row.direction === "output"
                            ? "destructive"
                            : row.direction === "goal"
                              ? "outline"
                              : "secondary"
                      }
                      className="capitalize"
                    >
                      {row.direction === "input"
                        ? "Entrada"
                        : row.direction === "output"
                          ? "Saída"
                          : row.direction === "goal"
                            ? "Meta"
                            : "Investimento"}
                    </Badge>
                  </TableCell>
                  <TableCell>{row.effectiveDate ? formatDateBR(row.effectiveDate) : "—"}</TableCell>
                  <TableCell className="text-right">{formatBRL(row.amount)}</TableCell>
                  <TableCell className="text-right">
                    {row.direction === "investment" || row.direction === "goal" ? (
                      <span className="text-xs text-muted-foreground">Somente leitura</span>
                    ) : (
                      <div className="inline-flex gap-2">
                        <Button variant="outline" size="icon" onClick={() => onEdit(row)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="destructive" size="icon" onClick={() => onDelete(row)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        </div>

        <div className="space-y-3 p-3 lg:hidden">
          {loading ? (
            <p className="py-8 text-center text-muted-foreground">Carregando ajustes...</p>
          ) : rows.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Nenhum ajuste manual cadastrado.</p>
          ) : (
            rows.map((row) => (
              <Card key={row.id} className="min-w-0">
                <CardContent className="space-y-4 p-4">
                  <p className="font-medium [overflow-wrap:anywhere]">{row.name || "—"}</p>
                  <dl className="grid min-w-0 grid-cols-2 gap-3 text-sm">
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Tipo</dt>
                      <dd className="mt-1">
                        <Badge
                          variant={
                            row.direction === "input"
                              ? "default"
                              : row.direction === "output"
                                ? "destructive"
                                : row.direction === "goal"
                                  ? "outline"
                                  : "secondary"
                          }
                          className="capitalize"
                        >
                          {row.direction === "input"
                            ? "Entrada"
                            : row.direction === "output"
                              ? "Saída"
                              : row.direction === "goal"
                                ? "Meta"
                                : "Investimento"}
                        </Badge>
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted-foreground">Data</dt>
                      <dd className="mt-1 [overflow-wrap:anywhere]">
                        {row.effectiveDate ? formatDateBR(row.effectiveDate) : "—"}
                      </dd>
                    </div>
                    <div className="col-span-2 min-w-0">
                      <dt className="text-muted-foreground">Valor</dt>
                      <dd className="mt-1 font-medium [overflow-wrap:anywhere]">
                        {formatBRL(row.amount)}
                      </dd>
                    </div>
                  </dl>
                  <div className="flex justify-end gap-2">
                    {row.direction === "investment" || row.direction === "goal" ? (
                      <span className="text-xs text-muted-foreground">Somente leitura</span>
                    ) : (
                      <>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-11 w-11"
                          aria-label={`Editar ajuste: ${row.name || "Sem descrição"}`}
                          onClick={() => onEdit(row)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="icon"
                          className="h-11 w-11"
                          aria-label={`Excluir ajuste: ${row.name || "Sem descrição"}`}
                          onClick={() => onDelete(row)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
