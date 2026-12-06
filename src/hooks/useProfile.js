import { useCallback, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { changePassword, updateProfile } from "../services/profileService";

// Same submit-state shape as the order/product mutations.
function useMutation(fn) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  const mutate = useCallback(
    async (input) => {
      setPending(true);
      setError(null);
      try {
        return { ok: true, result: await fn(input) };
      } catch (err) {
        setError(err.message);
        return { ok: false, error: err };
      } finally {
        setPending(false);
      }
    },
    [fn]
  );

  return { mutate, pending, error, resetError: () => setError(null) };
}

// After a successful save the user is re-read through AuthContext's own
// GET /auth/me, so the header and Settings show what the backend stored.
export function useUpdateProfile() {
  const { fetchCurrentUser } = useAuth();
  const fn = useCallback(
    async (changes) => {
      const result = await updateProfile(changes);
      await fetchCurrentUser().catch(() => null);
      return result;
    },
    [fetchCurrentUser]
  );
  return useMutation(fn);
}

export const useChangePassword = () => useMutation(changePassword);
