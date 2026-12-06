import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, CircleAlert, Loader2, Truck } from "lucide-react";
import Modal from "../ui/Modal";
import { Button, Checkbox } from "../ui/kit";
import { SkeletonBlock } from "../skeletons/primitives";
import { useAuth } from "../../context/AuthContext";
import { invalidate } from "../../hooks/useResource";
import { BATCH_MAX, batchErrorMessage, createBatch, rememberBatch } from "../../services/batchService";
import BatchRouteMap, { routeSummary } from "./BatchRouteMap";
import { BEST_DRIVER_MAX, findBestDrivers } from "../../services/accountService";
import { vehicleLabel } from "../../utils/roles";
import { formatTime, isToday } from "../../utils/format";

// The selected orders go to the driver as ONE batch (POST /batches): the
// driver accepts or declines all of them together, never one by one.

const STEPS = ["Orders", "Driver", "Send"];

const seen = (t) => {
  const ms = t == null ? NaN : Date.now() - new Date(typeof t === "number" ? t : String(t)).getTime();
  if (!Number.isFinite(ms) || ms < 0) return null;
  const min = Math.round(ms / 60000);
  return min < 1 ? "active now" : min < 60 ? `seen ${min} min ago` : `seen ${Math.round(min / 60)} h ago`;
};
const distance = (m) => (m == null ? null : m >= 1000 ? `${(m / 1000).toFixed(1)} km away` : `${Math.round(m)} m away`);
const eta = (s) => (s == null ? null : `${Math.max(1, Math.round(s / 60))} min to your shop`);

/** Waiting orders the batch can pick up: today's first, then older ones. */
export const dispatchableOrders = (orders) => {
  const waiting = orders.filter((o) => o.status === "PENDING");
  return { today: waiting.filter((o) => isToday(o.createdAt)), earlier: waiting.filter((o) => !isToday(o.createdAt)) };
};

const Steps = ({ step }) => (
  <ol className="mb-4 flex items-center gap-2 text-xs" aria-label="Steps">
    {STEPS.map((label, i) => {
      const done = i < step;
      const on = i === step;
      return (
        <li key={label} className="flex items-center gap-2" aria-current={on ? "step" : undefined}>
          <span
            className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-semibold ${
              done ? "bg-black text-white" : on ? "bg-brand text-black" : "bg-canvas text-gray"
            }`}
          >
            {done ? <Check size={12} strokeWidth={3} /> : i + 1}
          </span>
          <span className={on ? "font-semibold text-black" : "text-gray"}>{label}</span>
          {i < STEPS.length - 1 && <span className="h-px w-6 bg-line" aria-hidden="true" />}
        </li>
      );
    })}
  </ol>
);

const OrderRow = ({ order, checked, onToggle, status }) => (
  <li className="flex items-center gap-3 px-4 py-2.5">
    {onToggle && <Checkbox checked={checked} onChange={onToggle} label={`Include ${order.reference}`} />}
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-semibold">
        {order.reference}
        <span className="font-normal text-gray"> · {order.customerName || "Customer"}</span>
      </span>
      <span className="block truncate text-xs text-gray">
        {[order.region || order.address?.split(",")[0], `created ${formatTime(order.createdAt)}`].filter(Boolean).join(" · ")}
      </span>
      {status?.error && <span className="mt-0.5 block text-xs text-alert">{status.error}</span>}
    </span>
    {status && (
      <span className="shrink-0" aria-live="polite">
        {status.state === "sending" ? (
          <Loader2 size={16} className="animate-spin text-gray" aria-label="Sending" />
        ) : status.state === "done" ? (
          <span className="grid h-5 w-5 place-items-center rounded-full bg-brand" aria-label="Sent">
            <Check size={12} strokeWidth={3} />
          </span>
        ) : status.state === "failed" ? (
          <CircleAlert size={18} className="text-alert" aria-label="Failed" />
        ) : (
          <span className="text-xs text-gray">Queued</span>
        )}
      </span>
    )}
  </li>
);

/**
 * "Dispatch today's orders": review today's waiting orders, pick one of the
 * closest drivers (POST /routing/best-driver), then send them all as one batch.
 */
const DispatchTodayModal = ({ open, onClose, orders }) => {
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  // Snapshot on open so the list doesn't shift while orders refresh behind it.
  const [pool, setPool] = useState({ today: [], earlier: [] });
  const [includeEarlier, setIncludeEarlier] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [drivers, setDrivers] = useState({ loading: false, error: null, list: null });
  const [driver, setDriver] = useState(null);
  const [outcome, setOutcome] = useState(null); // { ok, batch?, error? }
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    const next = dispatchableOrders(orders);
    setPool(next);
    setIncludeEarlier(false);
    setSelected(new Set(next.today.map((o) => o.id)));
    setStep(0);
    setDriver(null);
    setOutcome(null);
    // Only when the dialog opens — later order refreshes must not reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const loadDrivers = () => {
    setDrivers({ loading: true, error: null, list: null });
    findBestDrivers({ limit: BEST_DRIVER_MAX })
      .then((list) => setDrivers({ loading: false, error: null, list }))
      .catch((error) => setDrivers({ loading: false, error, list: null }));
  };

  const shown = useMemo(() => (includeEarlier ? [...pool.today, ...pool.earlier] : pool.today), [pool, includeEarlier]);
  const chosen = shown.filter((o) => selected.has(o.id));
  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleEarlier = (on) => {
    setIncludeEarlier(on);
    setSelected((prev) => {
      const next = new Set(prev);
      pool.earlier.forEach((o) => (on ? next.add(o.id) : next.delete(o.id)));
      return next;
    });
  };

  const send = async () => {
    setSending(true);
    setOutcome(null);
    try {
      const batch = await createBatch({ driverId: driver.driverId, orderIds: chosen.map((o) => o.id) });
      rememberBatch(batch, { driverName: driver.name });
      setOutcome({ ok: true, batch });
    } catch (err) {
      setOutcome({ ok: false, error: batchErrorMessage(err) });
    }
    const scope = user?.id || user?.email || "me";
    invalidate(`orders:${scope}`);
    invalidate(`order:${scope}:`);
    setSending(false);
  };

  const tooMany = chosen.length > BATCH_MAX;
  const close = () => {
    if (!sending) onClose();
  };

  // A failed batch goes back to the driver step so it can go to someone else.
  const pickAnother = () => {
    setOutcome(null);
    setDriver(null);
    setStep(1);
    loadDrivers();
  };

  const locationMissing = drivers.error && /location/i.test(drivers.error.message || "");

  let body;
  let footer;
  if (step === 0) {
    body =
      pool.today.length + pool.earlier.length === 0 ? (
        <p className="rounded-xl bg-canvas p-4 text-center text-[13px] text-gray">
          No orders are waiting for a driver right now. New orders show up here as soon as they're created.
        </p>
      ) : (
        <>
          {pool.today.length === 0 && <p className="mb-3 rounded-xl bg-canvas px-4 py-3 text-[13px] text-gray">Nothing new today — but some earlier orders are still waiting.</p>}
          {pool.earlier.length > 0 && (
            <label className="mb-3 flex cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm">
              <Checkbox checked={includeEarlier} onChange={toggleEarlier} label="Include earlier waiting orders" />
              <span>
                Also include <span className="font-semibold">{pool.earlier.length}</span> waiting order{pool.earlier.length === 1 ? "" : "s"} from earlier days
              </span>
            </label>
          )}
          {shown.length > 0 && (
            <ul className="max-h-[42dvh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {shown.map((o) => (
                <OrderRow key={o.id} order={o} checked={selected.has(o.id)} onToggle={() => toggle(o.id)} />
              ))}
            </ul>
          )}
        </>
      );
    footer = (
      <>
        <span className={`mr-auto self-center text-[13px] ${tooMany ? "text-alert" : "text-gray"}`}>
          {tooMany ? `Up to ${BATCH_MAX} orders per batch — ${chosen.length} selected` : `${chosen.length} selected`}
        </span>
        <Button variant="outline" onClick={close}>
          Cancel
        </Button>
        <Button
          disabled={!chosen.length || tooMany}
          onClick={() => {
            setStep(1);
            if (!drivers.list) loadDrivers();
          }}
        >
          Find a driver
        </Button>
      </>
    );
  } else if (step === 1) {
    body = drivers.loading ? (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <SkeletonBlock key={i} className="h-16" />
        ))}
      </div>
    ) : drivers.error ? (
      <div className="rounded-xl bg-canvas p-4 text-sm">
        <p className="font-medium">{locationMissing ? "Set your pickup address first" : "Couldn't find drivers right now"}</p>
        <p className="mt-1 text-[13px] text-gray">{locationMissing ? "Drivers are matched to your shop's location." : drivers.error.message}</p>
        {locationMissing ? (
          <Button to="/settings?tab=pickup" size="sm" className="mt-3">
            Set pickup address
          </Button>
        ) : (
          <Button size="sm" variant="outline" className="mt-3" onClick={loadDrivers}>
            Try again
          </Button>
        )}
      </div>
    ) : !drivers.list?.length ? (
      <div className="rounded-xl bg-canvas p-4 text-center text-[13px] text-gray">
        No drivers are available near your shop right now.
        <Button size="sm" variant="outline" className="mt-3" onClick={loadDrivers}>
          Check again
        </Button>
      </div>
    ) : (
      <>
        <p className="mb-2 text-[13px] text-gray">
          Closest available drivers.{" "}
          {chosen.length === 1 ? (
            "The order goes to the one you pick."
          ) : (
            <>
              All <span className="font-semibold text-black">{chosen.length}</span> orders go to the one you pick.
            </>
          )}
        </p>
        <ul className="divide-y divide-line rounded-xl border border-line" role="radiogroup" aria-label="Driver">
          {drivers.list.map((c) => {
            const on = driver?.driverId === c.driverId;
            return (
              <li key={c.driverId}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={!c.driverId}
                  onClick={() => setDriver(c)}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${on ? "bg-brand-soft" : "hover:bg-canvas"}`}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft">
                    <Truck size={17} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.name}</span>
                    <span className="block truncate text-xs text-gray">
                      {[c.companyName, c.vehicleType && vehicleLabel(c.vehicleType), distance(c.distanceM), eta(c.etaSec), seen(c.lastSeenAt)].filter(Boolean).join(" · ") || "Available"}
                    </span>
                  </span>
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${on ? "border-black bg-black text-white" : "border-[#CFCFCA]"}`}>
                    {on && <Check size={12} strokeWidth={3} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </>
    );
    footer = (
      <>
        <Button variant="outline" onClick={() => setStep(0)}>
          Back
        </Button>
        <Button
          disabled={!driver}
          onClick={() => {
            setStep(2);
            send();
          }}
        >
          Send {chosen.length} order{chosen.length === 1 ? "" : "s"} as one batch
        </Button>
      </>
    );
  } else {
    const rowState = sending ? { state: "sending" } : outcome?.ok ? { state: "done" } : outcome ? { state: "failed" } : null;
    body = (
      <>
        <div className="mb-3 text-[13px] text-gray" aria-live="polite">
          {sending ? (
            <p>
              Sending {chosen.length} order{chosen.length === 1 ? "" : "s"} to <span className="font-semibold text-black">{driver?.name}</span> and working out the route…
            </p>
          ) : outcome?.ok ? (
            <>
              <p>
                Sent to <span className="font-semibold text-black">{driver?.name}</span> as one batch. They accept or decline all {chosen.length} together — you'll see their answer on each order.
              </p>
              {outcome.batch.route && <p className="mt-1 text-black/80">Planned route: {routeSummary(outcome.batch.route, outcome.batch.route.stops.length || chosen.length)}</p>}
            </>
          ) : outcome ? (
            <p role="alert" className="rounded-xl bg-alert-soft px-3 py-2 text-alert">
              Nothing was sent. {outcome.error}
            </p>
          ) : null}
        </div>
        {outcome?.ok && outcome.batch.route && <BatchRouteMap route={outcome.batch.route} className="mb-3 h-[220px]" />}
        <ul className="max-h-[34dvh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {chosen.map((o) => (
            <OrderRow key={o.id} order={o} status={rowState} />
          ))}
        </ul>
      </>
    );
    footer = sending ? null : outcome?.ok ? (
      <Button onClick={close}>Done</Button>
    ) : (
      <>
        <Button variant="outline" onClick={send}>
          Try again
        </Button>
        <Button onClick={pickAnother}>Pick another driver</Button>
      </>
    );
  }

  return (
    <Modal open={open} onClose={close} title="Dispatch today's orders" description="Send today's waiting orders to one driver in a single go." footer={footer}>
      <Steps step={step} />
      {body}
      {step === 1 && (
        <p className="mt-3 text-xs text-gray">
          The orders go as one batch: the driver accepts or declines all of them together, and gets the route through every drop-off.{" "}
          <Link to="/help" className="underline">How assignment works</Link>
        </p>
      )}
    </Modal>
  );
};

export default DispatchTodayModal;
