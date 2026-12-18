import { useCallback, useEffect, useState } from "react";
import { checkOllama, type OllamaStatus } from "../lib/ollama";

export function useOllamaStatus() {
  const [status, setStatus] = useState<OllamaStatus | null>(null);
  const [checking, setChecking] = useState(false);

  const refresh = useCallback(async () => {
    setChecking(true);
    setStatus(await checkOllama());
    setChecking(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { status, checking, refresh };
}
