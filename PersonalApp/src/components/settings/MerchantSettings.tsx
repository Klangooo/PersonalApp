import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import {
  normalizeMerchantName, normalizeMerchantPrefix, type MerchantRule,
} from "@/lib/merchant-categorization";
import {
  loadMerchantSnapshot, saveMerchantRule, deleteMerchantRule,
} from "@/lib/merchant-data";

type Snapshot = { rules: MerchantRule[]; categories: Cr6ca_categories[] };
type MerchantForm = {
  id?: string;
  name: string;
  matchType: "exact" | "prefix";
  defaultCategoryId: string | null;
};

const EMPTY_FORM: MerchantForm = {
  name: "", matchType: "exact", defaultCategoryId: null,
};
const SELECT_CLASS = "flex min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Não foi possível concluir a operação.";
}

export default function MerchantSettings() {
  const [snapshot, setSnapshot] = useState<Snapshot>({ rules: [], categories: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<MerchantForm>(EMPTY_FORM);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadMerchantSnapshot().then(
      (data) => {
        if (active) {
          setSnapshot(data);
          setLoading(false);
        }
      },
      (error: unknown) => {
        if (active) {
          setLoadError(errorMessage(error));
          setLoading(false);
        }
      },
    );
    return () => { active = false; };
  }, []);

  async function refresh(): Promise<Snapshot | null> {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await loadMerchantSnapshot();
      setSnapshot(data);
      return data;
    } catch (error) {
      setLoadError(errorMessage(error));
      return null;
    } finally {
      setLoading(false);
    }
  }

  // The snapshot includes only active expense categories; never borrow the mixed Settings list.
  const categories = snapshot.categories.filter(
    (category) => category.cr6ca_type === 100000000 && category.statecode === 0,
  );
  const categoryNames = new Map(
    categories.map((category) => [category.cr6ca_categoryid, category.cr6ca_name]),
  );
  const invalidDefault = !!form.defaultCategoryId && !categoryNames.has(form.defaultCategoryId);
  const busy = loading || saving || deletingId !== null;

  async function openEditor(rule?: MerchantRule) {
    setActionError(null);
    setNotice(null);
    const data = await refresh();
    if (!data) return;
    const current = rule ? data.rules.find((item) => item.id === rule.id) : undefined;
    if (rule && !current) {
      setActionError("Esta regra não está mais disponível. A lista foi atualizada.");
      return;
    }
    setForm(current ? {
      id: current.id, name: current.name, matchType: current.matchType,
      defaultCategoryId: current.defaultCategoryId,
    } : EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setFormError(null);
    if (!form.name.trim() || form.name.length > 200) {
      setFormError("Informe um nome/prefixo de até 200 caracteres.");
      return;
    }
    let normalizedName: string;
    try {
      normalizedName = form.matchType === "prefix"
        ? normalizeMerchantPrefix(form.name)
        : normalizeMerchantName(form.name);
    } catch {
      setFormError("Informe um nome válido após a normalização; nomes comuns não podem conter apenas pontuação.");
      return;
    }
    if (snapshot.rules.some((rule) =>
      rule.id !== form.id && rule.matchType === form.matchType && rule.normalizedName === normalizedName,
    )) {
      setFormError("Já existe uma regra deste tipo para este nome/prefixo normalizado.");
      return;
    }
    if (invalidDefault) {
      setFormError("Escolha uma categoria de despesa ativa ou selecione Sem padrão.");
      return;
    }
    setSaving(true);
    try {
      await saveMerchantRule(form);
    } catch (error) {
      setFormError(errorMessage(error));
      setSaving(false);
      return;
    }
    setDialogOpen(false);
    setNotice("Regra salva. As despesas existentes não foram alteradas.");
    await refresh();
    setSaving(false);
  }

  async function remove(rule: MerchantRule) {
    if (!window.confirm(`Remover regra "${rule.name}"? As despesas existentes não serão alteradas.`)) return;
    setDeletingId(rule.id);
    setActionError(null);
    setNotice(null);
    try {
      await deleteMerchantRule(rule.id);
      setNotice("Regra removida. As despesas existentes não foram alteradas.");
      await refresh();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setDeletingId(null);
    }
  }

  function defaultLabel(rule: MerchantRule) {
    if (!rule.defaultCategoryId) return "Sem padrão";
    return categoryNames.get(rule.defaultCategoryId) ?? "Categoria indisponível — edite para trocar ou remover o padrão.";
  }

  function actions(rule: MerchantRule) {
    return (
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" className="min-h-11" disabled={busy}
          aria-label={`Editar ${rule.name}`} onClick={() => void openEditor(rule)}>
          <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />Editar
        </Button>
        <Button variant="ghost" className="min-h-11 text-destructive hover:text-destructive"
          disabled={busy} aria-label={`Excluir ${rule.name}`} onClick={() => void remove(rule)}>
          <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
          {deletingId === rule.id ? "Excluindo..." : "Excluir"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Estabelecimentos</h2>
        <Button className="min-h-11" disabled={busy} onClick={() => void openEditor()}>
          <Plus className="mr-2 h-4 w-4" aria-hidden="true" />Novo estabelecimento
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Regras sugerem categorias para novos lançamentos. Alterar nome, tipo ou padrão
        muda o alcance das sugestões, sem modificar despesas existentes.
      </p>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
      {loadError && (
        <div role="alert" className="space-y-2 rounded-md border p-4">
          <p className="text-sm text-destructive">Erro ao carregar estabelecimentos: {loadError}</p>
          <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => void refresh()}>
            Tentar novamente
          </Button>
        </div>
      )}
      {loading ? <p role="status" className="py-8 text-muted-foreground">Carregando estabelecimentos...</p>
        : !loadError && (snapshot.rules.length === 0
          ? <p className="rounded-md border p-4 text-sm text-muted-foreground">Nenhum estabelecimento cadastrado.</p>
          : <>
            <div className="space-y-3 md:hidden">
              {snapshot.rules.map((rule) => (
                <Card key={rule.id}>
                  <CardContent className="space-y-3 p-4">
                    <h3 className="break-words font-medium">{rule.name}</h3>
                    <p className="text-sm">{rule.matchType === "prefix" ? "Guarda-chuva (prefixo literal)" : "Comum (nome exato)"}</p>
                    <p className="break-words text-sm">Categoria padrão: {defaultLabel(rule)}</p>
                    {actions(rule)}
                  </CardContent>
                </Card>
              ))}
            </div>
            <div className="hidden rounded-md border md:block">
              <Table className="table-fixed">
                <TableHeader><TableRow>
                  <TableHead>Nome/prefixo</TableHead><TableHead>Tipo</TableHead>
                  <TableHead>Categoria padrão</TableHead><TableHead className="w-56 text-right">Ações</TableHead>
                </TableRow></TableHeader>
                <TableBody>{snapshot.rules.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className="break-words font-medium">{rule.name}</TableCell>
                    <TableCell>{rule.matchType === "prefix" ? "Guarda-chuva" : "Comum"}</TableCell>
                    <TableCell className="break-words">{defaultLabel(rule)}</TableCell>
                    <TableCell>{actions(rule)}</TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            </div>
          </>)}

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!saving) setDialogOpen(open); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-h-[90dvh] overflow-y-auto sm:max-w-md [&>button]:min-h-11 [&>button]:min-w-11"
          onEscapeKeyDown={(event) => { if (saving) event.preventDefault(); }}
          onInteractOutside={(event) => { if (saving) event.preventDefault(); }}>
          <DialogHeader className="pr-10">
            <DialogTitle>{form.id ? "Editar estabelecimento" : "Novo estabelecimento"}</DialogTitle>
            <DialogDescription>Esta regra afeta apenas sugestões. Não altera despesas já salvas.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="merchant-name">Nome/prefixo</Label>
              <Input id="merchant-name" autoFocus required maxLength={200} disabled={saving}
                className="min-h-11 text-base" value={form.name} aria-describedby="merchant-name-help"
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
              <p id="merchant-name-help" className="text-sm text-muted-foreground">
                Até 200 caracteres. Nome comum ignora caixa, acentos e pontuação.
                Prefixo preserva pontuação: AIRBNB * corresponde ao início de AIRBNB * XXX;
                o * é literal, não um curinga. Entre prefixos sobrepostos, prevalece o mais longo.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="merchant-type">Tipo</Label>
              <select id="merchant-type" className={SELECT_CLASS} value={form.matchType} disabled={saving}
                onChange={(event) => setForm((current) => ({
                  ...current, matchType: event.target.value === "prefix" ? "prefix" : "exact",
                }))}>
                <option value="exact">Comum (nome exato normalizado)</option>
                <option value="prefix">Guarda-chuva (prefixo literal)</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="merchant-category">Categoria padrão (opcional)</Label>
              <select id="merchant-category" className={SELECT_CLASS} value={form.defaultCategoryId ?? ""}
                disabled={saving} aria-invalid={invalidDefault} aria-describedby={invalidDefault ? "merchant-category-warning" : undefined}
                onChange={(event) => setForm((current) => ({ ...current, defaultCategoryId: event.target.value || null }))}>
                <option value="">Sem padrão</option>
                {invalidDefault && <option value={form.defaultCategoryId!} disabled>Categoria indisponível</option>}
                {categories.map((category) => (
                  <option key={category.cr6ca_categoryid} value={category.cr6ca_categoryid}>{category.cr6ca_name}</option>
                ))}
              </select>
              {invalidDefault && <p id="merchant-category-warning" role="alert" className="text-sm text-destructive">
                A categoria atual não é uma despesa ativa. Troque a categoria ou selecione Sem padrão.
              </p>}
            </div>
            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" className="min-h-11" disabled={saving}
                onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" className="min-h-11" disabled={saving || invalidDefault}>
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
