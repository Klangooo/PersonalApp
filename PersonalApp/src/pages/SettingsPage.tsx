import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Cr6ca_categoriesService } from "@/generated/services/Cr6ca_categoriesService";
import type {
  Cr6ca_categories,
  Cr6ca_categoriesBase,
  Cr6ca_categoriescr6ca_type,
} from "@/generated/models/Cr6ca_categoriesModel";
import { DynamicIcon } from "@/lib/icon";
import { getSetting, setSetting } from "@/lib/appsettings";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import MerchantSettings from "@/components/settings/MerchantSettings";

const CategoryType = { Despesa: 100000000, Receita: 100000001 } as const;

interface CategoryForm {
  cr6ca_name: string;
  cr6ca_type: Cr6ca_categoriescr6ca_type;
  cr6ca_icon: string;
  cr6ca_color: string;
}

const DEFAULT_FORM: CategoryForm = {
  cr6ca_name: "",
  cr6ca_type: CategoryType.Despesa,
  cr6ca_icon: "",
  cr6ca_color: "#3b82f6",
};

interface SeedItem {
  name: string;
  type: Cr6ca_categoriescr6ca_type;
  color: string;
  icon: string;
}

const SEED_CATEGORIES: SeedItem[] = [
  // Despesas
  { name: "Moradia", type: CategoryType.Despesa, color: "#3b82f6", icon: "Home" },
  { name: "Alimentação", type: CategoryType.Despesa, color: "#f97316", icon: "Utensils" },
  { name: "Transporte", type: CategoryType.Despesa, color: "#06b6d4", icon: "Car" },
  { name: "Saúde", type: CategoryType.Despesa, color: "#ef4444", icon: "Heart" },
  { name: "Educação", type: CategoryType.Despesa, color: "#8b5cf6", icon: "GraduationCap" },
  { name: "Lazer", type: CategoryType.Despesa, color: "#ec4899", icon: "Smile" },
  { name: "Vestuário", type: CategoryType.Despesa, color: "#a855f7", icon: "Shirt" },
  { name: "Assinaturas", type: CategoryType.Despesa, color: "#0ea5e9", icon: "Repeat" },
  { name: "Investimentos", type: CategoryType.Despesa, color: "#22c55e", icon: "TrendingUp" },
  { name: "Impostos", type: CategoryType.Despesa, color: "#f59e0b", icon: "Landmark" },
  { name: "Pets", type: CategoryType.Despesa, color: "#84cc16", icon: "Dog" },
  { name: "Presentes", type: CategoryType.Despesa, color: "#d946ef", icon: "Gift" },
  { name: "Outros", type: CategoryType.Despesa, color: "#64748b", icon: "MoreHorizontal" },
  // Receitas
  { name: "Salário", type: CategoryType.Receita, color: "#16a34a", icon: "Wallet" },
  { name: "Proventos", type: CategoryType.Receita, color: "#10b981", icon: "Coins" },
  { name: "Outros", type: CategoryType.Receita, color: "#64748b", icon: "Plus" },
];

export default function SettingsPage() {
  // ── Tab 1: Categories ──
  const [categories, setCategories] = useState<Cr6ca_categories[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryForm>(DEFAULT_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState(false);

  // ── Tab 2: Preferences ──
  const [salary, setSalary] = useState("");
  const [salaryDay, setSalaryDay] = useState("");
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [savingSalary, setSavingSalary] = useState(false);
  const [savingDay, setSavingDay] = useState(false);

  // ── Tab 3: Seed ──
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  // ── Loaders ──
  async function loadCategories() {
    setLoadingCats(true);
    setCatError(null);
    const res = await Cr6ca_categoriesService.getAll({
      filter: "statecode eq 0",
      select: ["cr6ca_categoryid", "cr6ca_name", "cr6ca_color", "cr6ca_icon", "cr6ca_type"],
      orderBy: ["cr6ca_name asc"],
    });
    if (res.success) {
      setCategories(res.data);
    } else {
      setCatError(res.error?.message ?? "Erro ao carregar categorias");
    }
    setLoadingCats(false);
  }

  async function loadPreferences() {
    setLoadingPrefs(true);
    const [sal, day] = await Promise.all([
      getSetting("default_salary"),
      getSetting("default_salary_day"),
    ]);
    setSalary(sal ?? "");
    setSalaryDay(day ?? "");
    setLoadingPrefs(false);
  }

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void loadCategories();
        void loadPreferences();
      }
    });
    return () => { active = false; };
  }, []);

  // ── Category CRUD ──
  function openCreate() {
    setEditId(null);
    setForm(DEFAULT_FORM);
    setDialogOpen(true);
  }

  function openEdit(cat: Cr6ca_categories) {
    setEditId(cat.cr6ca_categoryid);
    setForm({
      cr6ca_name: cat.cr6ca_name,
      cr6ca_type: cat.cr6ca_type ?? CategoryType.Despesa,
      cr6ca_icon: cat.cr6ca_icon ?? "",
      cr6ca_color: cat.cr6ca_color ?? "#3b82f6",
    });
    setDialogOpen(true);
  }

  async function saveCategory() {
    if (!form.cr6ca_name.trim()) return;
    setSaving(true);
    try {
      if (editId) {
        await Cr6ca_categoriesService.update(editId, {
          cr6ca_name: form.cr6ca_name,
          cr6ca_color: form.cr6ca_color,
          cr6ca_icon: form.cr6ca_icon,
          cr6ca_type: form.cr6ca_type,
        });
      } else {
        await Cr6ca_categoriesService.create({
          cr6ca_name: form.cr6ca_name,
          cr6ca_color: form.cr6ca_color,
          cr6ca_icon: form.cr6ca_icon,
          cr6ca_type: form.cr6ca_type,
        } as Omit<Cr6ca_categoriesBase, "cr6ca_categoryid">);
      }
      setDialogOpen(false);
      await loadCategories();
    } finally {
      setSaving(false);
    }
  }

  async function deleteCategory(id: string) {
    if (!window.confirm("Excluir esta categoria?")) return;
    setDeletingCategory(true);
    setCatError(null);
    try {
      await Cr6ca_categoriesService.delete(id);
      // The generated delete service discards its result, so verify before removing the row.
      const result = await Cr6ca_categoriesService.getAll({
        filter: `cr6ca_categoryid eq ${id}`,
        select: ["cr6ca_categoryid"],
      });
      if (!result.success) {
        throw new Error(result.error?.message ?? "Não foi possível confirmar a exclusão.");
      }
      if (result.data.length > 0) {
        throw new Error("A categoria continua cadastrada; a exclusão pode ter sido bloqueada por uma referência.");
      }
      await loadCategories();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Não foi possível excluir a categoria.";
      setCatError(`${message} Se a categoria estiver vinculada a um estabelecimento, remova ou troque a categoria padrão na aba Estabelecimentos e tente novamente.`);
    } finally {
      setDeletingCategory(false);
    }
  }

  // ── Preferences ──
  async function saveSalary() {
    setSavingSalary(true);
    await setSetting("default_salary", salary);
    setSavingSalary(false);
  }

  async function saveSalaryDay() {
    setSavingDay(true);
    await setSetting("default_salary_day", salaryDay);
    setSavingDay(false);
  }

  // ── Seed ──
  async function seedCategories() {
    setSeeding(true);
    setSeedMessage(null);
    try {
      const res = await Cr6ca_categoriesService.getAll({
        filter: "statecode eq 0",
        select: ["cr6ca_categoryid", "cr6ca_name", "cr6ca_type"],
      });
      const existing = res.success ? res.data : [];
      const existingKeys = new Set(
        existing.map((c) => `${c.cr6ca_name}|${c.cr6ca_type}`)
      );
      let created = 0;
      for (const cat of SEED_CATEGORIES) {
        const key = `${cat.name}|${cat.type}`;
        if (!existingKeys.has(key)) {
          await Cr6ca_categoriesService.create({
            cr6ca_name: cat.name,
            cr6ca_color: cat.color,
            cr6ca_icon: cat.icon,
            cr6ca_type: cat.type,
          } as Omit<Cr6ca_categoriesBase, "cr6ca_categoryid">);
          created++;
        }
      }
      setSeedMessage(
        created > 0
          ? `${created} categoria(s) criada(s) com sucesso!`
          : "Todas as categorias padrão já existem."
      );
      await loadCategories();
    } catch {
      setSeedMessage("Erro ao popular categorias.");
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-muted-foreground">
          Gerencie categorias, estabelecimentos e preferências do app.
        </p>
      </div>

      <Tabs defaultValue="categories">
        <TabsList className="h-auto max-w-full flex-wrap justify-start gap-1">
          <TabsTrigger className="min-h-11" value="categories">Categorias</TabsTrigger>
          <TabsTrigger className="min-h-11" value="merchants">Estabelecimentos</TabsTrigger>
          <TabsTrigger className="min-h-11" value="preferences">Preferências</TabsTrigger>
          <TabsTrigger className="min-h-11" value="seed">Dados Iniciais</TabsTrigger>
        </TabsList>

        {/* ── Tab 1: Categorias ── */}
        <TabsContent value="categories" className="space-y-4">
          <div className="flex items-center justify-between pt-2">
            <h2 className="text-lg font-semibold">Categorias</h2>
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              Nova Categoria
            </Button>
          </div>

          {catError && (
            <p role="alert" className="text-sm text-destructive">{catError}</p>
          )}

          {loadingCats ? (
            <div className="flex items-center gap-2 text-muted-foreground py-8">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando...
            </div>
          ) : (
            <>
            <div className="space-y-3 md:hidden">
              {categories.length === 0 ? (
                <p className="rounded-md border p-4 text-center text-sm text-muted-foreground">
                  Nenhuma categoria cadastrada. Use "Dados Iniciais" para popular.
                </p>
              ) : (
                categories.map((cat) => (
                  <Card key={cat.cr6ca_categoryid}>
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start gap-3">
                        <span
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                          style={{ backgroundColor: cat.cr6ca_color ?? "#64748b" }}
                        >
                          <DynamicIcon name={cat.cr6ca_icon} className="h-4 w-4 text-white" />
                        </span>
                        <span className="min-w-0 break-words font-medium">
                          {cat.cr6ca_name}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {(cat.cr6ca_type as number) === CategoryType.Receita ? (
                          <Badge className="bg-green-600 hover:bg-green-700">Receita</Badge>
                        ) : (
                          <Badge variant="destructive">Despesa</Badge>
                        )}
                        <span className="inline-flex items-center gap-2 text-xs font-mono text-muted-foreground">
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border"
                            style={{ backgroundColor: cat.cr6ca_color ?? "#64748b" }}
                          />
                          {cat.cr6ca_color ?? "—"}
                        </span>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          variant="outline"
                          className="min-h-11"
                          onClick={() => openEdit(cat)}
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          Editar
                        </Button>
                        <Button
                          variant="ghost"
                          className="min-h-11 text-destructive hover:text-destructive"
                          disabled={deletingCategory}
                          onClick={() => deleteCategory(cat.cr6ca_categoryid)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Excluir
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
            <div className="hidden rounded-md border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Ícone</TableHead>
                    <TableHead>Nome</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Cor</TableHead>
                    <TableHead className="w-24 text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categories.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center text-muted-foreground py-8"
                      >
                        Nenhuma categoria cadastrada. Use "Dados Iniciais" para popular.
                      </TableCell>
                    </TableRow>
                  ) : (
                    categories.map((cat) => (
                      <TableRow key={cat.cr6ca_categoryid}>
                        <TableCell>
                          <span
                            className="inline-flex items-center justify-center w-7 h-7 rounded-full"
                            style={{ backgroundColor: cat.cr6ca_color ?? "#64748b" }}
                          >
                            <DynamicIcon
                              name={cat.cr6ca_icon}
                              className="h-4 w-4 text-white"
                            />
                          </span>
                        </TableCell>
                        <TableCell className="font-medium">
                          {cat.cr6ca_name}
                        </TableCell>
                        <TableCell>
                          {(cat.cr6ca_type as number) === CategoryType.Receita ? (
                            <Badge className="bg-green-600 hover:bg-green-700">
                              Receita
                            </Badge>
                          ) : (
                            <Badge variant="destructive">Despesa</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block w-4 h-4 rounded-full border"
                              style={{ backgroundColor: cat.cr6ca_color ?? "#64748b" }}
                            />
                            <span className="text-xs text-muted-foreground font-mono">
                              {cat.cr6ca_color ?? "—"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => openEdit(cat)}
                              title="Editar"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="min-h-11 min-w-11 text-destructive hover:text-destructive"
                              disabled={deletingCategory}
                              onClick={() => deleteCategory(cat.cr6ca_categoryid)}
                              title="Excluir"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            </>
          )}
        </TabsContent>

        {/* ── Tab 2: Preferências ── */}
        <TabsContent value="preferences" className="space-y-4">
          <h2 className="text-lg font-semibold pt-2">Preferências do App</h2>

          {loadingPrefs ? (
            <div className="flex items-center gap-2 text-muted-foreground py-8">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando preferências...
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Salário padrão</CardTitle>
                  <CardDescription>
                    Valor padrão de salário mensal (R$)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="salary-input">Valor (R$)</Label>
                    <Input
                      id="salary-input"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="5000.00"
                      value={salary}
                      onChange={(e) => setSalary(e.target.value)}
                    />
                  </div>
                  <Button onClick={saveSalary} disabled={savingSalary}>
                    {savingSalary && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Salvar
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Dia padrão do salário</CardTitle>
                  <CardDescription>
                    Dia do mês em que o salário costuma cair (1–31)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="salary-day-input">Dia</Label>
                    <Input
                      id="salary-day-input"
                      type="number"
                      min="1"
                      max="31"
                      placeholder="5"
                      value={salaryDay}
                      onChange={(e) => setSalaryDay(e.target.value)}
                    />
                  </div>
                  <Button onClick={saveSalaryDay} disabled={savingDay}>
                    {savingDay && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Salvar
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="merchants">
          <MerchantSettings />
        </TabsContent>

        {/* ── Tab 3: Dados Iniciais ── */}
        <TabsContent value="seed" className="space-y-4">
          <h2 className="text-lg font-semibold pt-2">Dados Iniciais</h2>
          <Card>
            <CardHeader>
              <CardTitle>Popular categorias padrão</CardTitle>
              <CardDescription>
                Cria {SEED_CATEGORIES.length} categorias pré-definidas (despesas e
                receitas). Categorias já existentes são ignoradas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                size="lg"
                onClick={seedCategories}
                disabled={seeding}
                className="w-full sm:w-auto"
              >
                {seeding ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Populando...
                  </>
                ) : (
                  "Popular categorias padrão"
                )}
              </Button>
              {seedMessage && (
                <p className="text-sm font-medium text-green-600">
                  {seedMessage}
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Dialog: Criar / Editar Categoria ── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-h-[90dvh] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editId ? "Editar Categoria" : "Nova Categoria"}
            </DialogTitle>
            <DialogDescription>
              {editId
                ? "Atualize os dados da categoria."
                : "Preencha os dados para criar uma nova categoria."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="cat-name">Nome</Label>
              <Input
                id="cat-name"
                placeholder="Ex: Alimentação"
                value={form.cr6ca_name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, cr6ca_name: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="cat-type">Tipo</Label>
              <Select
                value={form.cr6ca_type.toString()}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, cr6ca_type: v === CategoryType.Receita.toString() ? CategoryType.Receita : CategoryType.Despesa }))
                }
              >
                <SelectTrigger id="cat-type">
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={CategoryType.Despesa.toString()}>
                    Despesa
                  </SelectItem>
                  <SelectItem value={CategoryType.Receita.toString()}>
                    Receita
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cat-icon">Ícone (nome Lucide)</Label>
              <div className="flex gap-2 items-center">
                <Input
                  id="cat-icon"
                  className="min-w-0"
                  placeholder="Ex: Utensils, Car, Home"
                  value={form.cr6ca_icon}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, cr6ca_icon: e.target.value }))
                  }
                />
                <span className="shrink-0 w-9 h-9 flex items-center justify-center rounded-md border bg-muted">
                  <DynamicIcon name={form.cr6ca_icon} className="h-4 w-4" />
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cat-color">Cor</Label>
              <div className="flex gap-3 items-center">
                <Input
                  id="cat-color"
                  type="color"
                  className="w-14 h-9 p-1 cursor-pointer"
                  value={form.cr6ca_color}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, cr6ca_color: e.target.value }))
                  }
                />
                <span className="text-sm font-mono text-muted-foreground">
                  {form.cr6ca_color}
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              onClick={saveCategory}
              disabled={saving || !form.cr6ca_name.trim()}
            >
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editId ? "Salvar alterações" : "Criar categoria"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
