import { useAuth } from "../context/AuthContext";
import { readAccount, readCompanyId } from "../services/companyService";
import useResource from "./useResource";

// companyId normally comes from AuthContext's cache. If it's missing (e.g. a
// session restored before it was cached), GET /auth/me is asked once — it
// re-caches the id as a side effect.
export default function useCompany() {
  const { user, isAuthenticated, fetchCurrentUser } = useAuth();
  const companyId = readCompanyId(user);

  const resolver = useResource(
    isAuthenticated && !companyId ? `company:resolve:${user?.id || user?.email || "me"}` : null,
    () => fetchCurrentUser(),
    { staleTime: Infinity }
  );

  return {
    companyId,
    profile: readAccount(user),
    isResolving: !companyId && resolver.isLoading,
  };
}
