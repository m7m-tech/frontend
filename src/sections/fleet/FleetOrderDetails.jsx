import React, { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Check, FileText, MapPin, MessageCircle, Phone, Truck, X } from "lucide-react";
import { useDeliveryProof } from "../../hooks/useOrders";
import { useFleetOrders, useFleetRoster } from "../../hooks/useFleet";
import { driverMatches, minutesLate, packageText } from "../../utils/fleet";
import { isFailed } from "../../utils/orderStatus";
import { formatPrice, formatTime, formatWhen } from "../../utils/format";
import { vehicleLabel } from "../../utils/roles";
import { BackButton } from "../../components/ui/kit";
import { EmptyState, ErrorState } from "../../components/ui/States";
import { SkeletonBlock } from "../../components/skeletons/primitives";
import OrderTrackingMap from "../../components/orders/OrderTrackingMap";
import { FleetStatus, Panel, PanelTitle, PersonAvatar } from "../../components/fleet/FleetKit";

const Line = ({ icon: Icon, label, children }) => (
  <div className="flex items-start gap-3">
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-black/70">
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
    </span>
    <div className="min-w-0">
      <p className="text-[11px] text-gray">{label}</p>
      <div className="text-[13px] text-black">{children}</div>
    </div>
  </div>
);

const PAID_ONLINE = ["PAID", "ONLINE", "CARD", "PREPAID"];

/** Horizontal stepper: done steps dark with a tick, the current one lime. */
const Stepper = ({ steps }) => (
  <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
    {steps.map((s, i) => (
      <li key={s.key} className="relative flex flex-col items-center text-center">
        {i > 0 && <span className={`absolute right-1/2 top-[13px] h-[3px] w-full ${s.state === "todo" ? "bg-[#E3E3DE]" : "bg-black"}`} aria-hidden="true" />}
        <span
          className={`relative z-10 grid h-7 w-7 place-items-center rounded-full ${
            s.state === "failed"
              ? "bg-alert text-white"
              : s.state === "current"
                ? "bg-brand text-black ring-4 ring-brand-soft"
                : s.state === "done"
                  ? "bg-black text-white"
                  : "border-2 border-[#D6D6D1] bg-white text-[#BDBDB8]"
          }`}
        >
          {s.state === "failed" ? <X size={14} /> : s.state === "current" && s.key === "transit" ? <Truck size={13} /> : s.state === "current" ? <span className="h-2 w-2 rounded-full bg-black" /> : <Check size={13} strokeWidth={3} />}
        </span>
        <span className={`mt-2 text-[11px] sm:text-xs ${s.state === "todo" ? "text-gray" : "font-semibold text-black"}`}>{s.label}</span>
        <span className="text-[11px] text-gray">{s.time || ""}</span>
      </li>
    ))}
  </ol>
);

const buildSteps = (o) => {
  const ended = isFailed(o) || o.status === "CANCELLED";
  const steps = [
    { key: "created", label: "Created", time: o.createdAt && formatTime(o.createdAt) },
    { key: "assigned", label: "Assigned", time: o.assignedAt && formatTime(o.assignedAt) },
    ...(o.acceptedAt ? [{ key: "accepted", label: "Driver accepted", time: formatTime(o.acceptedAt) }] : []),
    { key: "transit", label: "On the way", time: o.pickedUpAt && formatTime(o.pickedUpAt) },
    ended
      ? { key: "end", label: o.status === "CANCELLED" ? "Cancelled" : "Couldn't deliver", time: o.cancelledAt && formatTime(o.cancelledAt) }
      : { key: "delivered", label: "Delivered", time: o.deliveredAt ? formatTime(o.deliveredAt) : o.eta ? `≈ ${formatTime(o.eta)}` : "" },
  ];
  // The step the order is in now.
  const currentKey = ended
    ? "end"
    : { PENDING: "created", NEEDS_REVIEW: "created", ASSIGNED: o.acceptedAt ? "accepted" : "assigned", IN_TRANSIT: "transit", DELIVERED: "delivered" }[o.status] || "created";
  const idx = steps.findIndex((s) => s.key === currentKey);
  return steps.map((s, i) => ({
    ...s,
    state: i < idx ? "done" : i > idx ? "todo" : ended ? "failed" : o.status === "DELIVERED" ? "done" : "current",
  }));
};

const buildActivity = (o) => {
  const who = o.driverName || "The driver";
  const items = [
    o.createdAt && { at: o.createdAt, text: `Sent by ${o.storeName || "the business"} through RouteX` },
    o.assignedAt && { at: o.assignedAt, text: o.driverName ? `Assigned to ${o.driverName}` : "Assigned to a driver" },
    o.acceptedAt && { at: o.acceptedAt, text: `${who} accepted the order` },
    o.pickedUpAt && { at: o.pickedUpAt, text: `${who} picked up the order and started the trip` },
    o.deliveredAt && { at: o.deliveredAt, text: `${who} delivered it${o.customerName ? ` to ${o.customerName}` : ""}` },
    o.cancelledAt && { at: o.cancelledAt, text: `Cancelled${o.reason ? ` · ${o.reason}` : ""}` },
  ].filter(Boolean);
  return items.sort((a, b) => new Date(b.at) - new Date(a.at));
};

const Proof = ({ orderId }) => {
  const { data, isLoading } = useDeliveryProof(orderId, true);
  if (isLoading) return <SkeletonBlock className="mt-4 h-40" />;
  if (!data) return null;
  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="mb-2 text-sm font-semibold">Proof of delivery</p>
      <img src={data.src} alt="Photo the driver took at delivery" className="max-h-64 rounded-xl border border-line object-cover" />
    </div>
  );
};

const FleetOrderDetails = () => {
  const { orderId } = useParams();
  const { orders, isLoading, error, data, refetch } = useFleetOrders();
  const roster = useFleetRoster("APPROVED");
  const [now] = useState(() => Date.now());
  const o = useMemo(() => orders.find((x) => String(x.id) === String(orderId)), [orders, orderId]);
  const driver = useMemo(() => (o ? roster.drivers.find((d) => driverMatches(d, o)) : null), [o, roster.drivers]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,412px)_minmax(0,1fr)]">
        <SkeletonBlock className="h-[520px] rounded-[20px]" />
        <SkeletonBlock className="h-[520px] rounded-[20px]" />
      </div>
    );
  }
  if (error && !data) return <ErrorState title="Unable to load this order." message={error.message} onRetry={refetch} className="min-h-[360px]" />;
  if (!o) {
    return (
      <div>
        <BackButton to="/fleet/orders" />
        <EmptyState title="Order not found" description="This order isn't among your company's orders." className="min-h-[320px]" />
      </div>
    );
  }

  const late = minutesLate(o, now);
  const cod = o.payment && !PAID_ONLINE.includes(String(o.payment).toUpperCase());
  const vehicle = driver?.vehicleType ? [vehicleLabel(driver.vehicleType), driver.vehicleNumber].filter(Boolean).join(" · ") : null;
  const phone = o.driverPhone || driver?.phone;
  const activity = buildActivity(o);
  const showMap = !["DELIVERED", "CANCELLED"].includes(o.status) && !isFailed(o);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <BackButton to="/fleet/orders" />
        <div className="mr-auto min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[clamp(1.5rem,2.2vw,1.85rem)] font-semibold leading-tight tracking-[-0.02em]">{o.reference}</h1>
            <FleetStatus order={o} now={now} />
          </div>
          <p className="text-[13px] text-gray">
            Created {formatWhen(o.createdAt)}
            {o.storeName ? ` by ${o.storeName}` : ""}
            {o.storeArea ? ` · Pickup at ${o.storeArea}` : ""}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,412px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Panel className="p-5">
            <PanelTitle>Customer &amp; delivery</PanelTitle>
            <div className="mt-4 space-y-4">
              <Line icon={MessageCircle} label="Customer">
                <p>{o.customerName || "—"}</p>
                {o.customerPhone && (
                  <a href={`tel:${o.customerPhone}`} className="text-[12px] text-gray hover:underline">
                    {o.customerPhone}
                  </a>
                )}
              </Line>
              <Line icon={MapPin} label="Delivery address">
                <p>{[o.region, o.address].filter(Boolean).join(", ") || "—"}</p>
                {o.coords && (
                  <p className="text-[12px] text-gray">
                    {o.coords.lat.toFixed(4)}, {o.coords.lng.toFixed(4)}
                  </p>
                )}
              </Line>
              {o.notes && (
                <Line icon={FileText} label="Notes">
                  <p>{o.notes}</p>
                </Line>
              )}
            </div>
          </Panel>

          <Panel className="p-5">
            <PanelTitle>Package</PanelTitle>
            <dl className="mt-3 divide-y divide-line text-[13px]">
              <div className="flex justify-between gap-3 py-2.5">
                <dt className="text-black/80">Sender</dt>
                <dd className="text-right">{o.storeName || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3 py-2.5">
                <dt className="text-black/80">Size</dt>
                <dd className="text-right">{packageText(o)}</dd>
              </div>
              {o.items.length > 0 && (
                <div className="py-2.5">
                  <ul className="space-y-1 text-[12px] text-gray">
                    {o.items.map((it, i) => (
                      <li key={it.id || i} className="flex justify-between gap-3">
                        <span className="truncate">
                          {it.quantity} × {it.name || "Item"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {o.total != null && (
                <div className="flex justify-between gap-3 py-3 text-sm font-semibold">
                  <dt>{cod ? "Collect on delivery" : "Order total"}</dt>
                  <dd>{formatPrice(o.total)}</dd>
                </div>
              )}
            </dl>
          </Panel>

          <Panel className="p-5">
            <PanelTitle>Driver</PanelTitle>
            {o.driverName ? (
              <div className="mt-4 flex items-center gap-3">
                <PersonAvatar src={driver?.avatar} name={o.driverName} size={40} />
                <div className="mr-auto min-w-0">
                  <p className="truncate text-sm font-semibold">{o.driverName}</p>
                  <p className="truncate text-[12px] text-gray">{[vehicle, phone].filter(Boolean).join(" · ") || "Driver details aren't in the order"}</p>
                </div>
                {phone && (
                  <a href={`tel:${phone}`} aria-label={`Call ${o.driverName}`} className="grid h-10 w-10 place-items-center rounded-full border border-line hover:bg-canvas">
                    <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-3 text-[13px] text-gray">No driver yet. The business picks a driver from RouteX's suggestions when it sends the order.</p>
            )}
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {showMap && (
            <Panel className="overflow-hidden p-0">
              <OrderTrackingMap order={o} shop={o.pickupCoords} className="h-[330px] rounded-none border-0" />
            </Panel>
          )}
          <Panel className="p-5">
            <PanelTitle>Order timeline</PanelTitle>
            {late != null && <p className="mt-2 rounded-xl bg-alert-soft px-3 py-2 text-[13px] text-alert">{late} min past the expected arrival time.</p>}
            {(isFailed(o) || o.status === "CANCELLED") && o.reason && <p className="mt-2 rounded-xl bg-alert-soft px-3 py-2 text-[13px] text-alert">{o.reason}</p>}
            <div className="mt-5 overflow-x-auto pb-1">
              <div className="min-w-[440px]">
                <Stepper steps={buildSteps(o)} />
              </div>
            </div>
            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-sm font-semibold">Activity</p>
              <ul className="space-y-2">
                {activity.map((a) => (
                  <li key={a.at + a.text} className="grid grid-cols-[48px_minmax(0,1fr)] gap-3 text-[12px]">
                    <span className="text-gray">{formatTime(a.at)}</span>
                    <span>{a.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            {o.status === "DELIVERED" && <Proof orderId={o.id} />}
          </Panel>
        </div>
      </div>
    </div>
  );
};

export default FleetOrderDetails;
