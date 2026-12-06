import { useCallback, useRef, useState } from "react";
import { invalidate } from "./useResource";

/**
 * Submit-state wrapper shared by every write. `invalidates` lists cache-key
 * prefixes to refresh after a successful call.
 */
export default function useMutation(fn, { invalidates = [] } = {}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const keysRef = useRef(invalidates);
  keysRef.current = invalidates;

  const mutate = useCallback(async (input) => {
    setPending(true);
    setError(null);
    try {
      const result = await fnRef.current(input);
      keysRef.current.forEach((prefix) => invalidate(prefix));
      return { ok: true, result };
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      return { ok: false, error: err };
    } finally {
      setPending(false);
    }
  }, []);

  const resetError = useCallback(() => setError(null), []);
  return { mutate, pending, error, resetError };
}
