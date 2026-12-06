import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Truck } from "lucide-react";
import Modal, { ConfirmDialog } from "../ui/Modal";
import { Button, FormField, fieldClass } from "../ui/kit";
import PhoneInput from "../ui/PhoneInput";
import { fullPhone, splitPhone } from "../auth/AuthKit";
import { useAssignDriver, useCancelOrder, useEditOrder } from "../../hooks/useOrders";
import { BEST_DRIVER_MAX, findBestDrivers } from "../../services/accountService";
import { vehicleLabel } from "../../utils/roles";
import { SkeletonBlock } from "../skeletons/primitives";

/** PATCH /orders/cancel — asks for the reason the API requires. */
export const CancelOrderDialog = ({ order, open, onClose }) => {
  const [reason, setReason] = useState("");
  const { mutate, pending, error, resetError } = useCancelOrder();
  const close = () => {
    setReason("");
    resetError();
    onClose();
  };
  const confirm = async () => {
    if (!reason.trim()) return;
    const res = await mutate({ orderId: order.id, reason: reason.trim() });
    if (res.ok) close();
  };
  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      onConfirm={confirm}
      title={`Cancel ${order.reference}?`}
      cancelLabel="Keep order"
      confirmLabel="Cancel order"
      pending={pending || !reason.trim()}
      error={error}
    >
      <p>The order won't be picked up. Items go back to your stock.</p>
      <label className="mt-3 block">
        <span className="mb-1.5 block text-[13px] text-black">Why are you cancelling?</span>
        <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={`${fieldClass} h-auto py-2.5`} placeholder="Customer asked to cancel" />
      </label>
    </ConfirmDialog>
  );
};

/** PATCH /orders/customer-name — customer, phone, address, area. */
export const EditOrderModal = ({ order, open, onClose }) => {
  const [form, setForm] = useState(null);
  const { mutate, pending, error, resetError } = useEditOrder();

  useEffect(() => {
    if (open) {
      const { dial, number } = splitPhone(order.customerPhone);
      setForm({ customerName: order.customerName || "", dial, phone: number, address: order.address || "", region: order.region || "" });
    }
  }, [open, order]);

  if (!form) return null;
  const close = () => {
    resetError();
    onClose();
  };
  const save = async (e) => {
    e.preventDefault();
    const changes = {};
    const phone = fullPhone(form.dial, form.phone);
    if (form.customerName.trim() !== (order.customerName || "")) changes.customerName = form.customerName.trim();
    if (phone !== order.customerPhone) changes.customerPhone = phone;
    if (form.address.trim() !== (order.address || "")) changes.address = form.address.trim();
    if (form.region.trim() !== (order.region || "")) changes.region = form.region.trim();
    if (!Object.keys(changes).length) return close();
    const res = await mutate({ orderId: order.id, ...changes });
    if (res.ok) close();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Edit customer and delivery"
      description="Changing the address finds the location again."
      footer={
        <>
          <Button variant="outline" onClick={close}>
            Discard
          </Button>
          <Button type="submit" form="edit-order" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </>
      }
    >
      <form id="edit-order" onSubmit={save} className="flex flex-col gap-3">
        {error && <p role="alert" className="rounded-xl bg-alert-soft px-3 py-2 text-sm text-alert">{error}</p>}
        <FormField label="Customer name">
          <input required className={fieldClass} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
        </FormField>
        <FormField label="Phone">
          <PhoneInput dial={form.dial} onDialChange={(dial) => setForm({ ...form, dial })} value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />
        </FormField>
        <FormField label="Address">
          <input required className={fieldClass} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </FormField>
        <FormField label="Area" hint="(optional)">
          <input className={fieldClass} value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="Al Rawdah" />
        </FormField>
      </form>
    </Modal>
  );
};

const seen = (t) => {
  const ms = t == null ? NaN : Date.now() - new Date(typeof t === "number" ? t : String(t)).getTime();
  if (!Number.isFinite(ms) || ms < 0) return null;
  const min = Math.round(ms / 60000);
  return min < 1 ? "active now" : min < 60 ? `seen ${min} min ago` : `seen ${Math.round(min / 60)} h ago`;
};
const distance = (m) => (m == null ? null : m >= 1000 ? `${(m / 1000).toFixed(1)} km away` : `${Math.round(m)} m away`);
const eta = (s) => (s == null ? null : `${Math.max(1, Math.round(s / 60))} min to your shop`);

/** POST /routing/best-driver → PATCH /orders/assign-driver. */
export const FindDriverModal = ({ order, open, onClose }) => {
  const [state, setState] = useState({ loading: false, error: null, candidates: null });
  const assign = useAssignDriver();

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setState({ loading: true, error: null, candidates: null });
    findBestDrivers({ limit: BEST_DRIVER_MAX })
      .then((candidates) => alive && setState({ loading: false, error: null, candidates }))
      .catch((err) => alive && setState({ loading: false, error: err, candidates: null }));
    return () => {
      alive = false;
    };
  }, [open]);

  const choose = async (driverId) => {
    const res = await assign.mutate({ orderId: order.id, driverId });
    if (res.ok) onClose();
  };

  const locationMissing = state.error && /location/i.test(state.error.message || "");

  return (
    <Modal open={open} onClose={onClose} title="Find a driver" description="The closest available drivers to your pickup address.">
      {assign.error && <p role="alert" className="mb-3 rounded-xl bg-alert-soft px-3 py-2 text-sm text-alert">{assign.error}</p>}
      {state.loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <SkeletonBlock key={i} className="h-16" />
          ))}
        </div>
      ) : state.error ? (
        <div className="rounded-xl bg-canvas p-4 text-sm">
          <p className="font-medium">{locationMissing ? "Set your pickup address first" : "Couldn't find drivers right now"}</p>
          <p className="mt-1 text-[13px] text-gray">{locationMissing ? "Drivers are matched to your shop's location." : state.error.message}</p>
          {locationMissing && (
            <Button to="/settings?tab=pickup" size="sm" className="mt-3">
              Set pickup address
            </Button>
          )}
        </div>
      ) : !state.candidates?.length ? (
        <p className="rounded-xl bg-canvas p-4 text-center text-[13px] text-gray">No drivers are available near your shop right now. Try again in a few minutes.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {state.candidates.map((c) => (
            <li key={c.driverId} className="flex items-center gap-3 px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft">
                <Truck size={17} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{c.name}</span>
                <span className="block truncate text-xs text-gray">
                  {[c.companyName, c.vehicleType && vehicleLabel(c.vehicleType), distance(c.distanceM), eta(c.etaSec), seen(c.lastSeenAt)].filter(Boolean).join(" · ") || "Available"}
                </span>
              </span>
              <Button size="sm" onClick={() => choose(c.driverId)} disabled={assign.pending || !c.driverId}>
                Assign
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-gray">
        The driver gets the order on their phone and can accept or decline it. <Link to="/help" className="underline">How assignment works</Link>
      </p>
    </Modal>
  );
};
