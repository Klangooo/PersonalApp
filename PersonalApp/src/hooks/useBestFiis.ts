import { useEffect, useRef, useState } from "react";
import { loadBestFiisMonths, saveBestFiisMonth } from "@/lib/best-fiis-data";
import { buildBestFiisSnapshot, type BestFiisMonth } from "@/lib/best-fiis-helpers";
import { monthKey } from "@/lib/utils";

interface MonthlyState {
  month: string;
  lists: BestFiisMonth[];
  loading: boolean;
  error: string | null;
}

export function useBestFiis() {
  const [currentMonth, setCurrentMonth] = useState(() => monthKey(new Date()));
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<MonthlyState>({
    month: currentMonth, lists: [], loading: true, error: null,
  });
  const generation = useRef(0);

  useEffect(() => {
    const updateMonth = () => setCurrentMonth(monthKey(new Date()));
    const timer = window.setInterval(updateMonth, 30_000);
    window.addEventListener("focus", updateMonth);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", updateMonth);
    };
  }, []);

  useEffect(() => {
    const request = ++generation.current;
    async function load() {
      setState({ month: currentMonth, lists: [], loading: true, error: null });
      try {
        const lists = await loadBestFiisMonths(currentMonth);
        if (request === generation.current) {
          setState({ month: currentMonth, lists, loading: false, error: null });
        }
      } catch (error) {
        if (request === generation.current) {
          setState({
            month: currentMonth, lists: [], loading: false,
            error: error instanceof Error ? error.message : "Erro ao carregar Melhores FIIs.",
          });
        }
      }
    }
    void load();
    return () => { generation.current = request + 1; };
  }, [currentMonth, revision]);

  const loading = state.loading || state.month !== currentMonth;
  const snapshot = !loading && !state.error
    ? buildBestFiisSnapshot(state.lists, currentMonth)
    : null;

  async function save(month: string, tickers: readonly string[]) {
    if (loading || state.error) throw new Error("Aguarde o carregamento das listas antes de salvar.");
    const actualMonth = monthKey(new Date());
    if (actualMonth !== currentMonth) {
      setCurrentMonth(actualMonth);
      throw new Error("O mês mudou. Confira a nova janela antes de salvar.");
    }
    const request = generation.current;
    const saved = await saveBestFiisMonth(month, tickers, actualMonth);
    if (request === generation.current && monthKey(new Date()) === actualMonth) {
      setState((previous) => ({
        ...previous,
        lists: [
          ...previous.lists.filter((list) => list.month !== month),
          ...(saved ? [saved] : []),
        ],
      }));
    }
  }

  return {
    currentMonth,
    lists: state.lists,
    snapshot,
    loading,
    error: state.error,
    retry: () => setRevision((value) => value + 1),
    save,
  };
}
