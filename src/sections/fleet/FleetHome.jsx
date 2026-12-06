import React, { useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { CircleCheck, Clock, Route, SlidersHorizontal, Truck, TriangleAlert, UserCheck, UserPlus, Users } from "lucide-react";
import { useFleetOrders, useFleetRoster } from "../../hooks/useFleet";
import { FLEET_ORDER_TABS, countTabs, driverActivity, etaCell, todaysOrders } from "../../utils/fleet";
import { pct } from "../../utils/format";
import { ErrorState } from "../../components/ui/States";
import { SkeletonBlock } from "../../components/skeletons/primitives";
import FleetOrdersMap from "../../components/fleet/FleetOrdersMap";
import { FleetStatus, OpenButton, OrderRef, Panel, PanelTitle, PersonAvatar, PillTabs, Th } from "../../components/fleet/FleetKit";
import parcelStack from "../../assets/fleet/parcel-stack.svg";
import progressArc from "../../assets/fleet/progress-arc.svg";

// Point on the design's progress arc (cubic Bézier in a 372×36 box).
const arcPoint = (t) => {
  const P = [
    [2, 32],
    [124.667, 5.333],
    [247.333, 5.333],
    [370, 32],
  ];
  const u = 1 - t;
  const c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return { x: c.reduce((s, k, i) => s + k * P[i][0], 0), y: c.reduce((s, k, i) => s + k * P[i][1], 0) };
};

const Chip = ({ to, icon: Icon, label, count, alert, style }) => (
  <Link
    to={to}
    style={style}
    className={`absolute flex h-9 items-center gap-[7px] whitespace-nowrap rounded-full pl-[9px] pr-3 text-xs shadow-[0_4px_12px_rgba(33,33,33,0.06)] transition hover:-translate-y-px ${
      alert ? "bg-alert-soft text-[#C62D10]" : "border border-border bg-white text-black"
    }`}
  >
    <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
    <span className="font-medium">{label}</span>
    <span className="font-bold">{count}</span>
  </Link>
);

const DeliveryProgress = ({ orders, loading }) => {
  const today = todaysOrders(orders);
  const c = countTabs(today);
  const share = pct(c.DELIVERED, today.length);
  const k = arcPoint(share / 100);
  return (
    <Panel className="relative h-[340px] overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[250px] bg-gradient-to-b from-[#EEF9DA] to-white" aria-hidden="true" />
      <img src={parcelStack} alt="" aria-hidden="true" className="absolute left-1/2 top-0 h-[250px] w-[412px] max-w-none -translate-x-1/2" />
      <div className="absolute inset-x-0 top-[190px] h-[70px] bg-gradient-to-b from-white/0 to-white" aria-hidden="true" />
      <PanelTitle action={<OpenButton to="/fleet/orders" label="Open orders" />} className="relative px-5 pt-4">
        Today&apos;s delivery progress
      </PanelTitle>
      {loading ? (
        <SkeletonBlock className="absolute inset-x-5 bottom-5 h-24" />
      ) : (
        <>
          <Chip to="/fleet/orders?tab=ACTIVE" icon={Clock} label="Active" count={c.ACTIVE} style={{ left: "6.8%", top: 70 }} />
          <Chip to="/fleet/orders?tab=ON_THE_WAY" icon={Truck} label="On the way" count={c.ON_THE_WAY} style={{ left: "51%", top: 62 }} />
          <Chip to="/fleet/orders?tab=DELIVERED" icon={CircleCheck} label="Delivered" count={c.DELIVERED} style={{ left: "10.7%", top: 148 }} />
          <Chip to="/fleet/orders?tab=DELAYED" icon={TriangleAlert} label="Delayed" count={c.DELAYED} alert={c.DELAYED > 0} style={{ left: "62.6%", top: 134 }} />

          <div className="absolute inset-x-5 top-[250px]">
            <div className="flex justify-between text-xs font-medium text-gray">
              {/* The edge labels step aside when the bubble sits on them. */}
              <span className={share < 12 ? "invisible" : ""}>0%</span>
              <span className={share > 88 ? "invisible" : ""}>100%</span>
            </div>
            <div className="relative h-9" role="img" aria-label={`${share}% of today's orders delivered`}>
              <img src={progressArc} alt="" aria-hidden="true" className="absolute inset-0 h-9 w-full" />
              <span
                className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-black bg-white"
                style={{ left: `${(k.x / 372) * 100}%`, top: k.y }}
                aria-hidden="true"
              />
              <span className="absolute -translate-x-1/2 rounded-full bg-black px-[9px] py-1 text-xs font-bold text-white" style={{ left: `${(k.x / 372) * 100}%`, top: k.y - 36 }}>
                {share}%
              </span>
            </div>
            <p className="mt-1.5 text-center text-[13px]">
              <span className="font-bold">
                {c.DELIVERED} / {today.length} orders
              </span>{" "}
              <span className="text-gray">delivered today ({share}%)</span>
            </p>
          </div>
        </>
      )}
    </Panel>
  );
};

/** Row of thin vertical ticks filled up to `share` (design's bar style). */
const TickBar = ({ share, alert }) => {
  const filled = Math.round((share / 100) * 24);
  return (
    <span className="flex h-3.5 items-stretch gap-[2px]" aria-hidden="true">
      {Array.from({ length: 24 }, (_, i) => (
        <span key={i} className={`w-[2px] rounded-full ${i < filled ? (alert ? "bg-alert" : "bg-black") : "bg-[#D9D9D5]"}`} />
      ))}
    </span>
  );
};

const DriversByStatus = ({ drivers, pending, orders, loading }) => {
  const counts = useMemo(() => {
    const c = { DELIVERING: 0, PICKING_UP: 0, FREE: 0 };
    for (const d of drivers) c[driverActivity(d, orders).key] += 1;
    return c;
  }, [drivers, orders]);
  const total = drivers.length;
  const rows = [
    { icon: Users, label: "In your fleet", value: total, share: total ? 100 : 0 },
    { icon: Truck, label: "Delivering", value: counts.DELIVERING, share: pct(counts.DELIVERING, total) },
    { icon: Route, label: "Picking up", value: counts.PICKING_UP, share: pct(counts.PICKING_UP, total) },
    { icon: UserCheck, label: "No active order", value: counts.FREE, share: pct(counts.FREE, total) },
    { icon: UserPlus, label: "Waiting to join", value: pending, share: pct(pending, total + pending), alert: pending > 0 },
  ];
  return (
    <Panel className="p-5">
      <PanelTitle action={<OpenButton to="/fleet/drivers" label="Open drivers" />}>Drivers by status</PanelTitle>
      {loading ? (
        <SkeletonBlock className="mt-4 h-36" />
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.label} className={`grid grid-cols-[18px_minmax(0,1fr)_28px_auto_34px] items-center gap-2.5 text-[13px] ${r.alert ? "text-alert" : "text-black"}`}>
              <r.icon size={17} strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{r.label}</span>
              <span className="text-right font-semibold">{r.value}</span>
              <TickBar share={r.share} alert={r.alert} />
              <span className="text-right text-[11px] text-gray">{r.share}%</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
};

const OrdersByBusiness = ({ orders, loading }) => {
  const today = todaysOrders(orders);
  const rows = useMemo(() => {
    const map = new Map();
    for (const o of today) {
      const key = o.storeId || o.storeName || "unknown";
      if (!map.has(key)) map.set(key, { key, name: o.storeName || "Unknown business", count: 0, onTheWay: 0 });
      const r = map.get(key);
      r.count += 1;
      if (o.status === "IN_TRANSIT") r.onTheWay += 1;
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [today]);
  const max = rows[0]?.count || 1;
  return (
    <Panel className="p-5">
      <PanelTitle
        action={<OpenButton to="/fleet/businesses" label="Open businesses" />}
        sub={`Today · ${today.length} order${today.length === 1 ? "" : "s"} from ${rows.length} business${rows.length === 1 ? "" : "es"}`}
      >
        Orders by business
      </PanelTitle>
      {loading ? (
        <SkeletonBlock className="mt-4 h-32" />
      ) : rows.length === 0 ? (
        <p className="mt-6 pb-2 text-center text-[13px] text-gray">No orders from businesses yet today.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.slice(0, 4).map((r) => (
            <li key={r.key}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="truncate">{r.name}</span>
                <span className="font-semibold">{r.count}</span>
              </div>
              <div className="mt-1 flex items-center gap-3">
                <span className="h-1 flex-1 overflow-hidden rounded-full bg-[#E3E3DE]">
                  <span className="block h-full rounded-full bg-black" style={{ width: `${(r.count / max) * 100}%` }} />
                </span>
                <span className="w-[72px] text-right text-[11px] text-gray">{r.onTheWay} on the way</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
};

const OrdersPanel = ({ orders, loading, now }) => {
  const [tab, setTab] = useState("ALL");
  const counts = useMemo(() => countTabs(orders, now), [orders, now]);
  const t = FLEET_ORDER_TABS.find((x) => x.key === tab);
  const rows = orders.filter((o) => t.match(o, now)).slice(0, 6);
  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <h2 className="mr-auto text-lg font-semibold">Orders</h2>
        <PillTabs tabs={FLEET_ORDER_TABS} value={tab} onChange={setTab} counts={counts} label="Order status" />
        <Link to={`/fleet/orders?tab=${tab}`} aria-label="Open orders with filters" title="Filters" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white hover:bg-canvas">
          <SlidersHorizontal size={17} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
      {loading ? (
        <div className="space-y-2 px-5 pb-5">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonBlock key={i} className="h-12" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="border-t border-line px-5 py-10 text-center text-[13px] text-gray">No {t.label.toLowerCase()} orders right now.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-canvas/70">
              <tr>
                <Th>Order ID</Th>
                <Th>Customer</Th>
                <Th>Drop-off</Th>
                <Th>Driver</Th>
                <Th>ETA</Th>
                <Th className="text-right">Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const eta = etaCell(o, now);
                return (
                  <tr key={o.id} className="border-t border-line">
                    <td className="py-2.5 pl-5 pr-4">
                      <OrderRef order={o} to={`/fleet/orders/${o.id}`} />
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="text-[13px]">{o.customerName || "—"}</p>
                      <p className="text-[11px] text-gray">{o.customerPhone || ""}</p>
                    </td>
                    <td className="max-w-[200px] px-4 py-2.5">
                      <p className="truncate text-[13px]">{o.region || "—"}</p>
                      <p className="truncate text-[11px] text-gray">{o.address || ""}</p>
                    </td>
                    <td className="px-4 py-2.5">
                      {o.driverName ? (
                        <span className="flex items-center gap-2 text-[13px]">
                          <PersonAvatar name={o.driverName} size={24} />
                          {o.driverName}
                        </span>
                      ) : (
                        <span className="text-[13px] text-gray">Unassigned</span>
                      )}
                    </td>
                    <td className={`px-4 py-2.5 text-[13px] font-semibold ${eta.alert ? "text-alert" : eta.muted ? "font-normal text-gray" : ""}`}>{eta.text}</td>
                    <td className="py-2.5 pl-4 pr-5 text-right">
                      <FleetStatus order={o} now={now} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
};

/** Delivery company dashboard. */
const FleetHome = () => {
  const { profile } = useOutletContext();
  const { orders, isLoading, error, data, refetch } = useFleetOrders();
  const roster = useFleetRoster("APPROVED");
  const pending = useFleetRoster("PENDING");
  const [now] = useState(() => Date.now());
  const active = useMemo(() => orders.filter((o) => ["IN_TRANSIT", "ASSIGNED", "PENDING"].includes(o.status)), [orders]);

  if (error && !data) {
    return (
      <Panel className="p-6">
        <ErrorState title="Unable to load your orders." message={error.message} onRetry={refetch} className="min-h-[320px]" />
      </Panel>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,412px)_minmax(0,1fr)]">
      <h1 className="sr-only">Dashboard</h1>
      <div className="flex flex-col gap-4">
        <DeliveryProgress orders={orders} loading={isLoading} />
        <DriversByStatus drivers={roster.drivers} pending={pending.drivers.length} orders={orders} loading={roster.isLoading} />
        <OrdersByBusiness orders={orders} loading={isLoading} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <Panel className="overflow-hidden">
          <FleetOrdersMap orders={active} hub={profile.coords} country={profile.country} now={now} className="h-[340px] lg:h-[336px]" />
        </Panel>
        <OrdersPanel orders={orders} loading={isLoading} now={now} />
      </div>
    </div>
  );
};

export default FleetHome;
