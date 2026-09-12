export const GoalStatus = {
  Ativa: 100000000,
  Concluida: 100000001,
  Cancelada: 100000002,
} as const;

export function statusLabel(status?: number): string {
  switch (status) {
    case GoalStatus.Ativa:
      return "Ativa";
    case GoalStatus.Concluida:
      return "Concluída";
    case GoalStatus.Cancelada:
      return "Cancelada";
    default:
      return "—";
  }
}

export function statusVariant(
  status?: number
): "default" | "secondary" | "destructive" {
  switch (status) {
    case GoalStatus.Concluida:
      return "secondary";
    case GoalStatus.Cancelada:
      return "destructive";
    default:
      return "default";
  }
}

export interface GoalNotesData {
  monthlyAllocation: number;
  notes: string;
}

export function parseGoalNotes(rawNotes?: string): GoalNotesData {
  if (!rawNotes) return { monthlyAllocation: 0, notes: "" };
  const trimmed = rawNotes.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed === "object" && parsed !== null) {
        return {
          monthlyAllocation: typeof parsed.monthlyAllocation === "number" ? parsed.monthlyAllocation : 0,
          notes: typeof parsed.notes === "string" ? parsed.notes : "",
        };
      }
    } catch {
      // Fallback
    }
  }
  const match = rawNotes.match(/\[budget:\s*([\d.]+)]/);
  if (match) {
    const alloc = parseFloat(match[1]);
    const cleanNotes = rawNotes.replace(/\[budget:\s*[\d.]+\b]/, "").trim();
    return { monthlyAllocation: isNaN(alloc) ? 0 : alloc, notes: cleanNotes };
  }
  return { monthlyAllocation: 0, notes: rawNotes };
}

export function serializeGoalNotes(monthlyAllocation: number, notes?: string): string | undefined {
  const cleanNotes = notes?.trim() || "";
  if (!monthlyAllocation && !cleanNotes) return undefined;
  return JSON.stringify({
    monthlyAllocation: monthlyAllocation || 0,
    notes: cleanNotes,
  });
}

