import { useEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Cr6ca_categories } from "@/generated/models/Cr6ca_categoriesModel";
import type { CategoryResolution } from "@/lib/merchant-categorization";
import { loadMerchantSnapshot, saveMerchantRule } from "@/lib/merchant-data";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resolution: Extract<CategoryResolution, { status: "conflict" }> | null;
  categories: Cr6ca_categories[];
  onResolved: (categoryId: string, savedDefault: boolean) => void | Promise<void>;
}

export function CategoryConflictDialog(props: Props) {
  const pendingRef = useRef(false);
  return (
    <Dialog open={props.open} onOpenChange={(next) => {
      if (!pendingRef.current) props.onOpenChange(next);
    }}>
      {props.open && props.resolution && (
        <ConflictContent
          key={`${props.resolution.identity.kind}:${props.resolution.identity.key}`}
          {...props}
          resolution={props.resolution}
          pendingRef={pendingRef}
        />
      )}
    </Dialog>
  );
}

function ConflictContent({
  onOpenChange,
  resolution,
  categories,
  onResolved,
  pendingRef,
}: Props & { resolution: NonNullable<Props["resolution"]>; pendingRef: RefObject<boolean> }) {
  const [categoryId, setCategoryId] = useState("");
  const [useDefault, setUseDefault] = useState(false);
  const [savedCategoryId, setSavedCategoryId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const { identity } = resolution;
  const choices = categories
    .filter(
      (category, index, all) =>
        category.statecode === 0 &&
        category.cr6ca_type === 100000000 &&
        resolution.categoryIds.includes(category.cr6ca_categoryid) &&
        all.findIndex((item) => item.cr6ca_categoryid === category.cr6ca_categoryid) === index
    )
    .sort((a, b) => a.cr6ca_name.localeCompare(b.cr6ca_name, "pt-BR"));

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  async function handleConfirm() {
    if (!categoryId || pendingRef.current) return;
    pendingRef.current = true;
    setSaving(true);
    setError(null);
    let persisted = savedCategoryId !== null;
    try {
      const snapshot = await loadMerchantSnapshot();
      if (!active.current) return;
      if (!snapshot.categories.some((category) =>
        category.cr6ca_categoryid === categoryId &&
        category.statecode === 0 &&
        category.cr6ca_type === 100000000
      )) {
        throw new Error("A categoria não está mais disponível. Atualize a busca e selecione outra categoria.");
      }

      if (useDefault && !persisted) {
        const currentRule = snapshot.rules.find(
          (rule) => rule.matchType === identity.kind && rule.normalizedName === identity.key
        );
        if (
          (identity.ruleId && currentRule?.id !== identity.ruleId) ||
          (!identity.ruleId && currentRule)
        ) {
          throw new Error("A regra deste estabelecimento mudou. Feche o diálogo e refaça a busca antes de salvar o padrão.");
        }
        await saveMerchantRule({
          ...(identity.ruleId ? { id: identity.ruleId } : {}),
          name: identity.label,
          matchType: identity.kind,
          defaultCategoryId: categoryId,
        });
        persisted = true;
        if (!active.current) return;
        setSavedCategoryId(categoryId);
      }

      if (persisted) {
        const confirmed = await loadMerchantSnapshot();
        if (!active.current) return;
        const rule = confirmed.rules.find(
          (item) => item.matchType === identity.kind && item.normalizedName === identity.key
        );
        if (rule?.defaultCategoryId !== categoryId) {
          throw new Error("Não foi possível confirmar o padrão atual. Refaça a busca.");
        }
      }
      await onResolved(categoryId, persisted);
      if (active.current) onOpenChange(false);
    } catch (cause) {
      if (active.current) {
        const detail = cause instanceof Error ? cause.message : "Erro ao resolver categoria.";
        setError(
          persisted
            ? `Padrão salvo; não foi possível atualizar a prévia. ${detail} Tente novamente ou refaça a busca.`
            : detail
        );
      }
    } finally {
      pendingRef.current = false;
      if (active.current) setSaving(false);
    }
  }

  return (
    <DialogContent
      className="sm:max-w-[480px]"
      onOpenAutoFocus={() => {
        returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }}
      onCloseAutoFocus={(event) => {
        if (returnFocus.current?.isConnected) {
          event.preventDefault();
          returnFocus.current.focus();
        }
      }}
      onEscapeKeyDown={(event) => {
        if (pendingRef.current) event.preventDefault();
      }}
      onInteractOutside={(event) => {
        if (pendingRef.current) event.preventDefault();
      }}
    >
      <DialogHeader>
        <DialogTitle>Resolver categoria</DialogTitle>
        <DialogDescription>
          Mais de uma categoria encontrada. Escolha a categoria para esta despesa.
        </DialogDescription>
      </DialogHeader>
      <p className="text-sm break-words">
        Padrão para <strong>{identity.label}</strong>
        {identity.kind === "prefix" ? " (guarda-chuva)" : " (estabelecimento exato)"}
      </p>
      <div className="space-y-2" aria-busy={saving}>
        <Label htmlFor="conflict-category">Categoria *</Label>
        <Select value={categoryId} onValueChange={setCategoryId} disabled={saving || savedCategoryId !== null}>
          <SelectTrigger id="conflict-category">
            <SelectValue placeholder="Selecione uma categoria" />
          </SelectTrigger>
          <SelectContent>
            {choices.map((category) => (
              <SelectItem key={category.cr6ca_categoryid} value={category.cr6ca_categoryid}>
                {category.cr6ca_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!choices.length && (
          <p role="alert" className="text-sm text-destructive">
            Nenhuma categoria válida disponível. Feche o diálogo e refaça a busca.
          </p>
        )}
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            checked={useDefault}
            onChange={(event) => setUseDefault(event.target.checked)}
            disabled={saving || savedCategoryId !== null}
          />
          Usar como categoria padrão deste estabelecimento
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
          Cancelar
        </Button>
        <Button onClick={handleConfirm} disabled={saving || !choices.some((category) => category.cr6ca_categoryid === categoryId)}>
          {saving ? "Confirmando..." : savedCategoryId ? "Tentar atualizar novamente" : "Confirmar"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
