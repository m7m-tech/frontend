import { useEffect, useMemo } from "react";
import { useAuth } from "../context/AuthContext";
import useResource, { patchResourceData, peekResource, resourceAge, seedResource } from "./useResource";
import useMutation from "./useMutation";
import {
  assignDriver,
  cancelOrder,
  createOrder,
  editOrder,
  fetchAllOrders,
  fetchFleetOrders,
  getDeliveryProof,
  getOrder,
  removeDriver,
  updateOrderStatus,
} from "../services/orderService";
import { isFleetOwner } from "../utils/roles";
import { byNewest } from "../utils/orderStatus";

const scope = (user) => user?.id || user?.email || "me";

// While some order can still change, the list is re-read once a minute (tab
// visible only). Every mounted useOrders shares one cache entry, and the age
// check below means they share one request too.
const LIST_REFRESH_MS = 60000;
const MOVING = ["PENDING", "NEEDS_REVIEW", "ASSIGNED", "IN_TRANSIT"];

const useListRefresh = (key, orders, refetch) => {
  const moving = orders.some((o) => MOVING.includes(o.status));
  useEffect(() => {
    if (!moving) return undefined;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (resourceAge(key) < LIST_REFRESH_MS - 1000) return;
      refetch();
    };
    const t = setInterval(tick, LIST_REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [moving, key, refetch]);
};

/** Every order for the signed-in account (store orders, or fleet orders for a fleet owner). */
export function useOrders() {
  const { user } = useAuth();
  const fleet = isFleetOwner(user);
  const resource = useResource(`orders:${scope(user)}`, () => (fleet ? fetchFleetOrders() : fetchAllOrders()), {
    staleTime: 2 * 60000, // the gateway is rate limited — refresh sparingly
  });
  const orders = useMemo(() => [...(resource.data?.items || [])].sort(byNewest), [resource.data]);
  useListRefresh(`orders:${scope(user)}`, orders, resource.refetch);
  return { ...resource, orders, complete: resource.data?.complete ?? true };
}

/**
 * One order. When the orders list is already loaded, the page opens with that
 * copy straight away (no GET /orders/:id); it's re-read from the server only
 * once the list copy is older than staleTime. The gateway is rate limited, so
 * opening several orders in a row no longer costs a request each.
 */
export function useOrder(orderId) {
  const { user } = useAuth();
  const key = orderId ? `order:${scope(user)}:${orderId}` : null;
  const listKey = `orders:${scope(user)}`;
  if (key) {
    const hit = peekResource(listKey)?.items?.find((o) => String(o.id) === String(orderId));
    if (hit) seedResource(key, hit, Date.now() - resourceAge(listKey));
  }
  // A fresh copy of one order also updates that row in the orders list, so
  // going back to the list shows the new status without another request.
  const load = async () => {
    const fresh = await getOrder(orderId);
    patchResourceData(listKey, (list) =>
      list?.items ? { ...list, items: list.items.map((o) => (String(o.id) === String(orderId) ? { ...o, ...fresh } : o)) } : list
    );
    return fresh;
  };
  return useResource(key, load, { staleTime: 60000 });
}

export function useDeliveryProof(orderId, enabled) {
  const { user } = useAuth();
  return useResource(enabled && orderId ? `proof:${scope(user)}:${orderId}` : null, () => getDeliveryProof(orderId), {
    staleTime: Infinity,
  });
}

const useOrderMutation = (fn) => {
  const { user } = useAuth();
  return useMutation(fn, { invalidates: [`orders:${scope(user)}`, `order:${scope(user)}:`] });
};

export const useCreateOrder = () => useOrderMutation(createOrder);
export const useCancelOrder = () => useOrderMutation(cancelOrder);
export const useEditOrder = () => useOrderMutation(editOrder);
export const useAssignDriver = () => useOrderMutation(assignDriver);
export const useRemoveDriver = () => useOrderMutation(removeDriver);
export const useUpdateOrderStatus = () => useOrderMutation(updateOrderStatus);
