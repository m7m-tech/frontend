import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { Check, FileText, Pencil, Phone, Truck } from "lucide-react";
import { useDeliveryProof, useOrder, useRemoveDriver } from "../hooks/useOrders";
import { useOrderLive } from "../hooks/useLiveTracking";
import BatchCard, { useOrderBatch } from "../components/orders/BatchCard";
import { ConfirmDialog } from "../components/ui/Modal";
import { Button, Card, LogoTile, Note, PageHeader, Pill, StatusPill } from "../components/ui/kit";
import { ErrorState } from "../components/ui/States";
import { SkeletonBlock } from "../components/skeletons/primitives";
import { CancelOrderDialog, EditOrderModal, FindDriverModal } from "../components/orders/OrderActions";
import OrderTrackingMap, { trackingFigures } from "../components/orders/OrderTrackingMap";
import { CANCELLABLE, EDITABLE } from "../services/orderService";
import { isFailed } from "../utils/orderStatus";
import { formatMoney, formatTime, formatWhen } from "../utils/format";
import { splitPhone } from "../components/auth/AuthKit";

const DRAFT_KEY = "routex-order-draft";
// No push channel from the backend (no WebSocket / SSE), so an open order is
// re-read on a timer while it can still change: quicker once a driver is on
// it, slower while it waits. Only while the tab is visible, and never sooner
// than MIN_GAP_MS after the last read (the gateway is rate limited).
const REFRESH_MS = { PENDING: 20000, ASSIGNED: 20000, IN_TRANSIT: 20000, NEEDS_REVIEW: 45000 };
const MIN_GAP_MS = 10000;
const MAP_STATUSES = ["PENDING", "NEEDS_REVIEW", "ASSIGNED", "IN_TRANSIT"];

/** Re-reads the order on an interval until it's delivered / cancelled / failed. */
const useLiveRefresh = (status, refetch, updatedAt) => {
  const lastRef = useRef(updatedAt);
  lastRef.current = updatedAt;
  const every = REFRESH_MS[status];
  useEffect(() => {
    if (!every) return undefined;
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (lastRef.current && Date.now() - lastRef.current < MIN_GAP_MS) return;
      refetch();
    };
    const t = setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [every, refetch]);
};

const Label = ({ children }) => <p className="text-xs text-gray">{children}</p>;

/** Timeline steps from the timestamps the order actually carries. */
const buildSteps = (o) => {
  const rank = { PENDING: 0, NEEDS_REVIEW: 0, ASSIGNED: 1, IN_TRANSIT: 2, DELIVERED: 3 };
  const reached = rank[o.status] ?? 0;
  const steps = [
    { title: o.partnerName ? `Sent to ${o.partnerName}` : "Order created", detail: "You created the order", at: o.createdAt },
    {
      title: "Assigned",
      detail: o.driverName ? `${o.driverName} will pick it up from your shop` : "A driver will pick it up from your shop",
      at: o.assignedAt,
    },
    { title: "On the way", detail: o.eta ? `Expected around ${formatTime(o.eta)}` : null, at: o.pickedUpAt },
    {
      title: "Delivered",
      detail: o.status === "DELIVERED" ? (o.customerName ? `Handed to ${o.customerName} at the door` : "Handed to the customer") : "We'll show the proof of delivery here",
      at: o.deliveredAt,
    },
  ];
  if (o.status === "CANCELLED" || isFailed(o)) {
    const lastDone = Math.max(0, steps.findIndex((s, i) => i > 0 && !s.at) - 1);
    return [
      ...steps.slice(0, lastDone + 1).map((s) => ({ ...s, state: "done" })),
      {
        title: o.status === "CANCELLED" ? "Cancelled" : "Couldn't deliver",
        detail: o.reason || (o.status === "CANCELLED" ? "Cancelled before pickup" : "The delivery attempt failed"),
        at: o.cancelledAt || o.updatedAt,
        state: "stopped",
      },
    ];
  }
  return steps.map((s, i) => ({ ...s, state: i < reached || (i === reached && o.status === "DELIVERED") ? "done" : i === reached ? "current" : "todo" }));
};

const StepIcon = ({ state }) => {
  if (state === "done")
    return (
      <span className="grid h-6 w-6 place-items-center rounded-full bg-brand text-black">
        <Check size={14} strokeWidth={3} />
      </span>
    );
  if (state === "current")
    return (
      <span className="grid h-6 w-6 place-items-center rounded-full bg-brand">
        <span className="h-2.5 w-2.5 rounded-full bg-black" />
      </span>
    );
  if (state === "stopped") return <span className="block h-6 w-6 rounded-full border-2 border-alert bg-alert-soft" />;
  return <span className="block h-6 w-6 rounded-full border-2 border-line bg-white" />;
};

const Timeline = ({ steps, className = "mt-4" }) => (
  <ol className={className}>
    {steps.map((s, i) => (
      <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
        {i < steps.length - 1 && (
          <span className={`absolute left-[11px] top-6 h-[calc(100%-24px)] w-0.5 ${s.state === "done" ? "bg-black" : "bg-line"}`} aria-hidden="true" />
        )}
        <span className="relative z-10 shrink-0">
          <StepIcon state={s.state} />
        </span>
        <div className="flex min-w-0 flex-1 justify-between gap-3">
          <div>
            <p className={`text-sm ${s.state === "todo" ? "text-gray" : "font-semibold text-black"} ${s.state === "stopped" ? "text-alert!" : ""}`}>{s.title}</p>
            {s.detail && <p className="text-xs text-gray">{s.detail}</p>}
          </div>
          {s.at && s.state !== "todo" && <span className="shrink-0 text-xs text-gray">{formatTime(s.at)}</span>}
        </div>
      </li>
    ))}
  </ol>
);

const Proof = ({ order }) => {
  const proof = useDeliveryProof(order.id, order.status === "DELIVERED");
  if (order.status !== "DELIVERED") return null;
  if (proof.isLoading) return <SkeletonBlock className="mt-5 h-48 rounded-xl" />;
  if (!proof.data)
    return <Note icon={FileText} className="mt-5">{proof.error ? "The proof of delivery couldn't be loaded." : "No proof photo was uploaded for this delivery."}</Note>;
  return (
    <figure className="mt-5">
      <img src={proof.data.src} alt={`Proof of delivery for ${order.reference}`} className="max-h-72 w-full rounded-xl bg-canvas object-cover sm:w-1/2" />
      <figcaption className="mt-1.5 text-xs text-gray">Photo taken at the door{proof.data.takenAt || order.deliveredAt ? ` at ${formatTime(proof.data.takenAt || order.deliveredAt)}` : ""}</figcaption>
    </figure>
  );
};

const OrderDetails = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { profile } = useOutletContext() || {};
  const { data: order, isLoading, error, refetch, updatedAt } = useOrder(orderId);
  const [dialog, setDialog] = useState(null);
  useLiveRefresh(order?.status, refetch, updatedAt);
  const live = useOrderLive(order);
  const batchInfo = useOrderBatch(order);
  const unassign = useRemoveDriver();

  if (isLoading) {
    return (
      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <SkeletonBlock className="h-[480px] rounded-2xl" />
        <SkeletonBlock className="h-[480px] rounded-2xl" />
      </div>
    );
  }
  if (error && !order) {
    return (
      <Card>
        <ErrorState title={error.status === 404 ? "We couldn't find this order." : "Unable to load this order."} message={error.message} onRetry={refetch} className="min-h-[360px]" />
      </Card>
    );
  }

  const o = order;
  const steps = buildSteps(o);
  const shop = o.pickupCoords || profile?.coords || null;
  const showMap = MAP_STATUSES.includes(o.status);
  // The header pill uses the same figures as the map (backend ETA first).
  const figures = trackingFigures(o, shop, live.run ? live.now : Date.now(), live.run);
  const inBatch = batchInfo.open; // batch orders change only through the batch
  const cod = !o.payment || /CASH|COD|DELIVERY/i.test(String(o.payment));
  const subtitle = [
    `Created ${formatWhen(o.createdAt)}`,
    o.pickedUpAt && o.status !== "DELIVERED" && `picked up from your shop at ${formatTime(o.pickedUpAt)}`,
    o.status === "DELIVERED" && o.deliveredAt && `delivered ${formatTime(o.deliveredAt)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const sendAgain = () => {
    const { dial, number } = splitPhone(o.customerPhone);
    const [firstName, ...rest] = (o.customerName || "").split(" ");
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        firstName,
        lastName: rest.join(" "),
        dial,
        phone: number,
        address: o.address || "",
        items: o.items.filter((it) => it.productId).map((it) => ({ productId: it.productId, name: it.name || "Item", price: it.unitPrice, stock: null, quantity: it.quantity })),
      })
    );
    navigate("/orders/new");
  };

  const contactName = o.partnerName || o.driverName;
  const contactPhone = o.partnerPhone || o.driverPhone;

  return (
    <div>
      <PageHeader
        back="/orders"
        title={o.reference}
        subtitle={subtitle}
        actions={
          <>
            {o.status === "ASSIGNED" && !inBatch && (
              <Button variant="outline" onClick={() => setDialog("unassign")}>
                Remove driver
              </Button>
            )}
            {CANCELLABLE.includes(o.status) && !inBatch && (
              <Button variant="danger-outline" onClick={() => setDialog("cancel")}>
                Cancel order
              </Button>
            )}
            <Button variant="outline" to={`/help/contact?order=${encodeURIComponent(o.reference)}`}>
              Get help
            </Button>
            {(o.status === "DELIVERED" || o.status === "CANCELLED") && <Button onClick={sendAgain}>Send again</Button>}
          </>
        }
      >
        <StatusPill status={o.status} />
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">Customer and delivery</h2>
              {EDITABLE.includes(o.status) && !inBatch && (
                <button type="button" onClick={() => setDialog("edit")} aria-label="Edit customer and delivery" className="grid h-8 w-8 place-items-center rounded-full text-gray hover:bg-canvas hover:text-black">
                  <Pencil size={15} />
                </button>
              )}
            </div>
            <div className="mt-3 space-y-3 text-[13px]">
              <div>
                <Label>Customer</Label>
                <p className="text-black">
                  {o.customerName || "—"}
                  {o.customerPhone && (
                    <>
                      {" · "}
                      <span dir="ltr">{o.customerPhone}</span>
                    </>
                  )}
                </p>
              </div>
              <div>
                <Label>Address</Label>
                <p className="text-black">{[o.address, o.region].filter(Boolean).join(" · ") || "—"}</p>
              </div>
              {o.notes && (
                <div>
                  <Label>Notes for the driver</Label>
                  <p className="text-black">{o.notes}</p>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-[15px] font-semibold">Items and payment</h2>
            {o.items.length === 0 ? (
              <p className="mt-3 text-[13px] text-gray">No items listed.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {o.items.map((it, i) => (
                  <li key={it.id || i} className="flex items-center gap-2.5 text-[13px]">
                    <span className="rounded-md border border-line px-1.5 py-0.5 text-[11px]">× {it.quantity}</span>
                    <span className="min-w-0 flex-1 truncate">{it.name || "Item"}</span>
                    <span className="font-semibold">{it.unitPrice !== null ? formatMoney(it.unitPrice * it.quantity, { decimals: true }) : "—"}</span>
                  </li>
                ))}
              </ul>
            )}
            <hr className="my-3 border-line" />
            <div className="flex justify-between text-xs text-gray">
              <span>Items</span>
              <span className="font-semibold text-black">{formatMoney(o.total, { decimals: true })}</span>
            </div>
            <div className="mt-1 flex justify-between text-sm font-semibold">
              <span>{cod ? (o.status === "DELIVERED" ? "Cash collected" : "Customer pays the driver") : "Paid"}</span>
              <span className="text-[17px]">{formatMoney(o.total, { decimals: true })}</span>
            </div>
          </Card>

          <BatchCard order={o} info={batchInfo} />

          {contactName ? (
            <Card className="flex items-center gap-3 p-4">
              <LogoTile name={contactName} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{o.partnerName ? `Delivered by ${o.partnerName}` : `Driver: ${o.driverName}`}</p>
                {contactPhone && (
                  <p className="text-xs text-gray">
                    <span dir="ltr">{contactPhone}</span>
                    {o.partnerName ? " · they reach the driver for you" : ""}
                  </p>
                )}
              </div>
              {contactPhone && (
                <a href={`tel:${contactPhone}`} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line px-4 text-[13px] font-medium hover:bg-canvas">
                  <Phone size={14} aria-hidden="true" /> Call
                </a>
              )}
            </Card>
          ) : (
            o.status === "PENDING" &&
            !inBatch && (
              <Card className="p-4">
                <p className="text-sm font-semibold">No driver yet</p>
                <p className="mt-0.5 text-xs text-gray">Pick one of the drivers closest to your shop.</p>
                <Button size="sm" className="mt-3" onClick={() => setDialog("driver")}>
                  <Truck size={15} /> Find a driver
                </Button>
              </Card>
            )
          )}
        </div>

        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[19px] font-semibold">
              {o.status === "DELIVERED" ? "Delivered" : o.status === "CANCELLED" ? "Cancelled" : "Where your order is"}
            </h2>
            {o.status === "IN_TRANSIT" && figures.expectedAt && (
              <Pill tone="green" dot={false} className="px-3 py-1 text-[13px]">
                Expected around {formatTime(figures.expectedAt)}
              </Pill>
            )}
          </div>
          {showMap ? (
            <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <Timeline steps={steps} className="mt-0" />
              <OrderTrackingMap order={o} shop={shop} fetchedAt={updatedAt} className="h-[260px] xl:h-full xl:min-h-[250px]" />
            </div>
          ) : (
            <Timeline steps={steps} />
          )}
          {o.status === "IN_TRANSIT" && (
            <Note icon={FileText} className="mt-5">
              You can't cancel after pickup. If something is wrong, {contactName ? `call ${contactName}` : "contact support"} and they will reach the driver.
            </Note>
          )}
          {o.status === "NEEDS_REVIEW" && (
            <Note icon={FileText} className="mt-5">
              This order needs a look before it can go out — check the customer's details and address, then save them.
            </Note>
          )}
          <Proof order={o} />
        </Card>
      </div>

      <CancelOrderDialog order={o} open={dialog === "cancel"} onClose={() => setDialog(null)} />
      <EditOrderModal order={o} open={dialog === "edit"} onClose={() => setDialog(null)} />
      <FindDriverModal order={o} open={dialog === "driver"} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={dialog === "unassign"}
        onClose={() => {
          unassign.resetError();
          setDialog(null);
        }}
        onConfirm={async () => {
          const res = await unassign.mutate({ orderId: o.id });
          if (res.ok) setDialog(null);
        }}
        title={`Remove the driver from ${o.reference}?`}
        cancelLabel="Keep driver"
        confirmLabel="Remove driver"
        pending={unassign.pending}
        error={unassign.error}
      >
        <p>
          {o.driverName ? `${o.driverName} won't deliver this order. ` : ""}It goes back to waiting, and you can pick another driver right away.
        </p>
      </ConfirmDialog>
    </div>
  );
};

export default OrderDetails;
