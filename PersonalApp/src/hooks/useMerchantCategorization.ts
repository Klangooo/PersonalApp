import { useCallback, useEffect, useRef, useState } from "react";
import { createMerchantSession } from "@/lib/merchant-data";

export function useMerchantCategorization(open: boolean) {
  const session = useRef(createMerchantSession());
  const [warnings, setWarnings] = useState<readonly string[]>([]);
  useEffect(() => {
    session.current = createMerchantSession();
  }, [open]);
  const search = useCallback(async (name: string) => {
    const current = session.current;
    const result = await current.search(name);
    if (session.current === current) setWarnings([...current.warnings]);
    return result;
  }, []);
  const reset = useCallback(() => {
    session.current = createMerchantSession();
    setWarnings([]);
  }, []);
  const refresh = useCallback(async () => {
    const next = createMerchantSession();
    session.current = next;
    await next.refresh();
    if (session.current === next) setWarnings([]);
  }, []);
  return { search, reset, refresh, warnings };
}
