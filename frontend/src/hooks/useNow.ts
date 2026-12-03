// frontend/src/hooks/useNow.ts
import { useEffect, useState } from "react";

export function useNow(intervalMs = 5000) {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now());
    }, intervalMs);

    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
