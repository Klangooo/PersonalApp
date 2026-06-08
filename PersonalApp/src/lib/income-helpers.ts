export const IncomeType = {
  Salario: 100000000,
  Provento: 100000001,
  Outro: 100000002,
} as const;

export function typeLabel(type?: number): string {
  switch (type) {
    case IncomeType.Salario:
      return "Salário";
    case IncomeType.Provento:
      return "Provento";
    case IncomeType.Outro:
      return "Outro";
    default:
      return "—";
  }
}

export function buildIncomeMonthFilter(mk: string): string {
  const [year, month] = mk.split("-").map(Number);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const start = `${year}-${String(month).padStart(2, "0")}-01T00:00:00Z`;
  const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00Z`;
  return `statecode eq 0 and cr6ca_income_date ge ${start} and cr6ca_income_date lt ${end}`;
}
