import { useCallback, useMemo, useState } from "react";
import { useOrders } from "./useOrders";
import { driverMatches } from "../utils/fleet";
import { useAuth } from "../context/AuthContext";
import useResource, { peekResource, setResourceData } from "./useResource";
import useMutation from "./useMutation";
import {
  listAllFleetDrivers,
  listFleetDrivers,
  normalizeDriver,
  regenerateJoinCode,
  setDriverStatus,
  setDriverVehicle,
  setJoinCodeEnabled,
} from "../services/accountService";
import { readAccount } from "../services/companyService";

const key = (user) => `fleet-drivers:${user?.id || user?.email || "me"}`;

/** GET /owner/drivers for one status tab and page. */
export function useFleetDrivers({ status, page = 1, limit = 20 } = {}) {
  const { user } = useAuth();
  return useResource(`${key(user)}:${status || "ALL"}:${page}:${limit}`, () => listFleetDrivers({ status, page, limit }), {
    staleTime: 60000,
  });
}

/**
 * GET /fleet/orders with each order's driver filled in from the fleet roster:
 * the orders carry the driver's id but not always the name or phone.
 */
export function useFleetOrders() {
  const res = useOrders();
  const roster = useFleetRoster("APPROVED");
  const orders = useMemo(() => {
    if (!roster.drivers.length) return res.orders;
    return res.orders.map((o) => {
      if (!o.driverId || (o.driverName && o.driverPhone)) return o;
      const d = roster.drivers.find((x) => driverMatches(x, o));
      return d ? { ...o, driverName: o.driverName || d.name, driverPhone: o.driverPhone || d.phone } : o;
    });
  }, [res.orders, roster.drivers]);
  return { ...res, orders };
}

/** Every driver with one membership status (all pages). */
export function useFleetRoster(status = "APPROVED") {
  const { user } = useAuth();
  const res = useResource(rosterKey(user, status), () => listAllFleetDrivers({ status }), { staleTime: 60000 });
  return { ...res, drivers: res.data?.items || [] };
}

const rosterKey = (user, status) => `${key(user)}:roster:${status}`;

// Rewrites one cached roster list in place (only if it has been loaded).
const patchRoster = (user, status, fn) => {
  const k = rosterKey(user, status);
  if (!peekResource(k)) return; // not loaded yet: it will load fresh from the server
  setResourceData(k, (data) => ({ ...data, items: fn(data.items), total: undefined }));
};

// Only the fields the PATCH response actually carried (normalizeDriver fills
// gaps with fallbacks such as "Driver" that mustn't overwrite real values).
const known = (d) => Object.fromEntries(Object.entries(d || {}).filter(([k, v]) => v != null && v !== "" && !(k === "name" && v === "Driver")));

const sameDriver = (a, id) => String(a.id) === String(id);

/**
 * Approve / reject. After the PATCH succeeds the cached lists are updated
 * here instead of re-fetching both rosters: re-fetching right after a write
 * tripped the gateway's rate limit (429) and left the driver in "Join
 * requests". The lists refresh from the server on their normal schedule.
 */
export function useDriverStatus() {
  const { user } = useAuth();
  const run = useCallback(
    async (input) => {
      const result = await setDriverStatus(input);
      let moved = null;
      patchRoster(user, "PENDING", (items) => {
        moved = items.find((d) => sameDriver(d, input.driverId)) || null;
        return items.filter((d) => !sameDriver(d, input.driverId));
      });
      if (input.status === "APPROVED") {
        const fromServer = result && typeof result === "object" && (result.id || result.userId) ? normalizeDriver(result) : null;
        const driver = { ...(moved || {}), ...known(fromServer), status: "APPROVED", joinedAt: fromServer?.joinedAt || new Date().toISOString() };
        patchRoster(user, "APPROVED", (items) => [driver, ...items.filter((d) => !sameDriver(d, input.driverId))]);
      }
      return result;
    },
    [user]
  );
  return useMutation(run);
}

/** PATCH /owner/drivers/:id/vehicle, then the cached roster is updated in place. */
export function useDriverVehicle() {
  const { user } = useAuth();
  const run = useCallback(
    async (input) => {
      const result = await setDriverVehicle(input);
      patchRoster(user, "APPROVED", (items) =>
        items.map((d) => (sameDriver(d, input.driverId) ? { ...d, vehicleType: input.vehicleType, vehicleNumber: input.vehicleNumber } : d))
      );
      return result;
    },
    [user]
  );
  return useMutation(run);
}

/**
 * The company's driver invite code (from GET /auth/me) with
 * POST /companies/me/code/regenerate and PATCH /companies/me/code.
 * Changes are kept locally and the account is re-read so every screen
 * (header chip, Drivers, Settings) shows the same code.
 */
export function useJoinCode() {
  const { user, fetchCurrentUser } = useAuth();
  const account = readAccount(user);
  const [local, setLocal] = useState({});
  const [state, setState] = useState({ busy: false, error: "" });
  const code = local.code ?? account.joinCode;
  const enabled = local.enabled ?? account.joinCodeEnabled ?? true;

  const run = useCallback(
    async (fn) => {
      setState({ busy: true, error: "" });
      try {
        await fn();
        setState({ busy: false, error: "" });
        fetchCurrentUser?.().catch(() => {});
        return true;
      } catch (err) {
        setState({ busy: false, error: err.message || "Something went wrong. Please try again." });
        return false;
      }
    },
    [fetchCurrentUser]
  );

  const regenerate = () =>
    run(async () => {
      const next = await regenerateJoinCode();
      if (next) setLocal((l) => ({ ...l, code: next }));
    });

  const setEnabled = (on) =>
    run(async () => {
      await setJoinCodeEnabled(on);
      setLocal((l) => ({ ...l, enabled: on }));
    });

  return { code, enabled, regenerate, setEnabled, ...state };
}
