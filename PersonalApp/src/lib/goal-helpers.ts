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
