import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Calendar, Car, CreditCard, House, Mail, MapPin, MoreHorizontal, Phone, Route } from "lucide-react";
import { useFleetOrders, useFleetRoster } from "../../hooks/useFleet";
import { DRIVER_ACTIVITY, driverActivity, etaCell, minutesLate, ordersOfDriver } from "../../utils/fleet";
import { isFailed } from "../../utils/orderStatus";
import { formatDate, formatTime, isToday, pct } from "../../utils/format";
import { vehicleLabel } from "../../utils/roles";
import { BackButton, Button } from "../../components/ui/kit";
import { EmptyState, ErrorState } from "../../components/ui/States";
import { SkeletonBlock } from "../../components/skeletons/primitives";
import FleetLiveMap from "../../components/fleet/FleetLiveMap";
import { useLiveChannel, useTick } from "../../hooks/useLiveTracking";
import { ChannelNote, liveLabel } from "./FleetLive";
import { VehicleModal } from "../../components/fleet/DriverDialogs";
import { EyeLink, FilterPill, FleetStatus, Panel, PersonAvatar, PillTabs, SoftPill, Th } from "../../components/fleet/FleetKit";

const DAY = 86400000;
const RANGES = [
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 0, label: "All time" },
];

const Info = ({ icon: Icon, label, children }) => (
  <div className="flex items-start gap-3">
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-black/70">
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
    </span>
    <div className="min-w-0">
      <p className="text-[11px] text-gray">{label}</p>
      <div className="truncate text-[13px] text-black">{children}</div>
    </div>
  </div>
);

const Tile = ({ label, value, sub }) => (
  <div className="rounded-2xl bg-canvas px-3.5 py-3">
    <p className="text-[12px] text-black/80">{label}</p>
    <p className="mt-0.5 text-[22px] font-semibold leading-tight">{value}</p>
    <p className="text-[11px] text-gray">{sub}</p>
  </div>
);

const MoreMenu = ({ onVehicle }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="grid h-11 w-11 place-items-center rounded-full border border-line bg-white hover:bg-canvas">
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-[600] w-48 rounded-2xl border border-line bg-white p-1.5 shadow-xl">
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false);
              onVehicle();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] hover:bg-canvas"
          >
            <Car size={16} strokeWidth={1.75} /> Edit vehicle
          </button>
        </div>
      )}
    </div>
  );
};

/** Deliveries per day for the last five days; today's bar is lime. */
const DayBars = ({ orders, now }) => {
  const days = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(now - (4 - i) * DAY);
    const key = d.toDateString();
    return { key, label: d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric" }), value: orders.filter((o) => o.deliveredAt && new Date(o.deliveredAt).toDateString() === key).length, today: i === 4 };
  });
  const max = Math.max(1, ...days.map((d) => d.value));
  return (
    <div className="mt-2 grid grid-cols-5 items-end gap-3" style={{ height: 112 }} role="img" aria-label={days.map((d) => `${d.label}: ${d.value}`).join(", ")}>
      {days.map((d) => (
        <div key={d.key} className="flex h-full flex-col items-center justify-end gap-1">
          <span className="text-[11px] font-semibold">{d.value}</span>
          <span className={`w-full max-w-[60px] rounded-xl ${d.today ? "bg-brand" : "bg-black"}`} style={{ height: `${Math.max(6, (d.value / max) * 70)}px` }} />
          <span className="whitespace-nowrap text-[10px] text-gray">{d.label}</span>
        </div>
      ))}
    </div>
  );
};

const buildEvents = (orders) =>
  orders
    .flatMap((o) => [
      o.pickedUpAt && { at: o.pickedUpAt, text: `Picked up ${o.reference}`, place: o.storeName || o.storeArea, order: o, type: "Pickup", tone: "green" },
      o.deliveredAt && o.status === "DELIVERED" && { at: o.deliveredAt, text: `Delivered ${o.reference}`, place: o.region || o.address, order: o, type: "Delivered", tone: "gray" },
      isFailed(o) && { at: o.updatedAt, text: `Couldn't deliver ${o.reference}`, place: o.region || o.address, order: o, type: "Failed", tone: "red" },
      o.assignedAt && { at: o.assignedAt, text: `Assigned ${o.reference}`, place: o.storeName, order: o, type: "Assigned", tone: "blue" },
    ])
    .filter((e) => e && e.at)
    .sort((a, b) => new Date(b.at) - new Date(a.at));

const FleetDriverDetails = () => {
  const { driverId } = useParams();
  const roster = useFleetRoster("APPROVED");
  const { orders, isLoading: ordersLoading } = useFleetOrders();
  const [now] = useState(() => Date.now());
  const [period, setPeriod] = useState("TODAY");
  const [tab, setTab] = useState("ORDERS");
  const [range, setRange] = useState(7);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const live = useLiveChannel("fleet");
  const tick = useTick(true, 5000) + (live.offsetMs || 0);

  const driver = roster.drivers.find((d) => String(d.id) === String(driverId));
  const mine = useMemo(() => (driver ? ordersOfDriver(driver, orders) : []), [driver, orders]);

  if (roster.isLoading) return <SkeletonBlock className="h-[560px] rounded-[20px]" />;
  if (roster.error && !roster.data) return <ErrorState title="Unable to load this driver." message={roster.error.message} onRetry={roster.refetch} className="min-h-[360px]" />;
  if (!driver) {
    return (
      <div>
        <BackButton to="/fleet/drivers" />
        <EmptyState title="Driver not found" description="This driver isn't an approved member of your fleet." className="min-h-[320px]" />
      </div>
    );
  }

  const activity = driverActivity(driver, orders);
  const liveEntry = live.drivers[String(driver.userId || driver.id)] || null;
  const onBoard = mine.filter((o) => o.status === "ASSIGNED" || o.status === "IN_TRANSIT");
  const signal = liveLabel(liveEntry, tick);
  const current = activity.order;
  const inPeriod = mine.filter((o) => (period === "TODAY" ? isToday(o.createdAt) : now - new Date(o.createdAt).getTime() < 7 * DAY));
  const delivered = inPeriod.filter((o) => o.status === "DELIVERED");
  const timed = delivered.filter((o) => o.eta && o.deliveredAt);
  const onTime = timed.filter((o) => new Date(o.deliveredAt) <= new Date(o.eta)).length;
  const failed = inPeriod.filter(isFailed).length;
  const listed = mine.filter((o) => !range || now - new Date(o.createdAt).getTime() < range * DAY);
  const events = buildEvents(listed);

  // Trip progress: time since pickup over the time until the ETA.
  const tripShare =
    current?.status === "IN_TRANSIT" && current.pickedUpAt && current.eta
      ? Math.min(100, Math.max(0, pct(now - new Date(current.pickedUpAt).getTime(), new Date(current.eta).getTime() - new Date(current.pickedUpAt).getTime())))
      : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <BackButton to="/fleet/drivers" />
        <PersonAvatar src={driver.avatar} name={driver.name} size={48} />
        <div className="mr-auto min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[clamp(1.5rem,2.2vw,1.85rem)] font-semibold leading-tight tracking-[-0.02em]">{driver.name}</h1>
            <SoftPill tone={activity.tone}>{activity.label}</SoftPill>
          </div>
          <p className="text-[13px] text-gray">{driver.joinedAt ? `In your fleet since ${formatDate(driver.joinedAt)}` : "In your fleet"}</p>
        </div>
        {driver.phone && (
          <Button variant="outline" onClick={() => (window.location.href = `tel:${driver.phone}`)}>
            <Phone size={16} /> Call
          </Button>
        )}
        <MoreMenu onVehicle={() => setVehicleOpen(true)} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,412px)_minmax(0,1fr)]">
        <Panel className="p-5">
          <h2 className="text-lg font-semibold">Contact and vehicle</h2>
          <div className="mt-4 space-y-3.5">
            <Info icon={Phone} label="Phone">
              {driver.phone ? (
                <a href={`tel:${driver.phone}`} className="hover:underline">
                  {driver.phone}
                </a>
              ) : (
                "—"
              )}
            </Info>
            {driver.email && (
              <Info icon={Mail} label="Email">
                {driver.email}
              </Info>
            )}
            <Info icon={Car} label="Vehicle">
              {driver.vehicleType ? vehicleLabel(driver.vehicleType) : <button type="button" onClick={() => setVehicleOpen(true)} className="font-semibold text-brand-ink hover:underline">Set vehicle</button>}
            </Info>
            <Info icon={CreditCard} label="Plate">
              {driver.vehicleNumber || "—"}
            </Info>
            {driver.licenseExpiry && (
              <Info icon={CreditCard} label="Licence">
                Valid until {formatDate(driver.licenseExpiry)}
              </Info>
            )}
            <Info icon={Calendar} label="Joined">
              {formatDate(driver.joinedAt)}
            </Info>
          </div>
        </Panel>

        <Panel className="grid min-w-0 overflow-hidden md:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
          <div className="relative min-h-[300px] border-b border-line md:border-b-0 md:border-r">
            {liveEntry?.location || onBoard.some((o) => o.coords) ? (
              <FleetLiveMap
                drivers={[{ id: String(driver.userId || driver.id), name: driver.name, live: liveEntry }]}
                selectedId={String(driver.userId || driver.id)}
                orders={onBoard}
                className="h-full min-h-[300px]"
              >
                <span className="pointer-events-none absolute left-3 top-3 z-[500] inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium shadow-sm">
                  <span className={`h-1.5 w-1.5 rounded-full ${signal.tone === "green" ? "animate-pulse bg-brand" : "bg-gray"}`} aria-hidden="true" />
                  {signal.text}
                  {onBoard.length > 0 && ` · ${onBoard.length} order${onBoard.length === 1 ? "" : "s"} on board`}
                </span>
              </FleetLiveMap>
            ) : (
              <div className="grid h-full min-h-[300px] place-items-center bg-canvas/60 p-6 text-center text-[13px] text-gray">
                <div>
                  <p>{driver.name.split(" ")[0]} isn't sharing a location and has no order on board right now.</p>
                  <div className="mx-auto mt-3 max-w-xs">
                    <ChannelNote phase={live.phase} />
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Right now</h2>
              {current && <span className="text-sm font-semibold">{current.reference}</span>}
            </div>
            {ordersLoading ? (
              <SkeletonBlock className="mt-4 h-32" />
            ) : current ? (
              <>
                <div className="mt-4 space-y-3">
                  <Info icon={House} label={current.status === "IN_TRANSIT" ? "Picked up" : "Picking up from"}>
                    {[current.storeName, current.pickedUpAt && formatTime(current.pickedUpAt)].filter(Boolean).join(" · ") || "—"}
                  </Info>
                  <Info icon={MapPin} label="Dropping off">
                    {[current.region || current.address, current.customerName].filter(Boolean).join(" · ") || "—"}
                  </Info>
                </div>
                {current.eta && (
                  <div className="mt-4">
                    <div className="flex justify-between text-[13px]">
                      <span className="font-semibold">ETA {etaCell(current, now).text}</span>
                      {minutesLate(current, now) != null && <span className="text-alert">Late</span>}
                    </div>
                    {tripShare != null && (
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[#E3E3DE]">
                        <span className="block h-full rounded-full bg-black" style={{ width: `${tripShare}%` }} />
                      </span>
                    )}
                  </div>
                )}
                <Button variant="outline" size="sm" to={`/fleet/orders/${current.id}`} className="mt-4">
                  Open order
                </Button>
              </>
            ) : (
              <p className="mt-4 text-[13px] text-gray">{DRIVER_ACTIVITY.FREE.label}. Orders a business assigns to {driver.name.split(" ")[0]} show up here.</p>
            )}
          </div>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Performance</h2>
            <PillTabs
              tabs={[
                { key: "TODAY", label: "Today" },
                { key: "WEEK", label: "This week" },
              ]}
              value={period}
              onChange={setPeriod}
              label="Period"
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Tile label="Delivered" value={delivered.length} sub={`of ${inPeriod.length} assigned`} />
            <Tile label="On time" value={timed.length ? `${pct(onTime, timed.length)}%` : "—"} sub={timed.length ? `${timed.length - onTime} late` : "No ETA to compare"} />
            <Tile label="Couldn't deliver" value={failed} sub={period === "TODAY" ? "today" : "last 7 days"} />
            <Tile label="Active now" value={current ? 1 : 0} sub={current ? current.reference : "no order"} />
          </div>
          <p className="mt-5 text-sm font-semibold">Deliveries per day</p>
          <DayBars orders={mine} now={now} />
        </Panel>

        <Panel className="min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 px-5 py-4">
            <PillTabs
              tabs={[
                { key: "ORDERS", label: "Orders" },
                { key: "EVENTS", label: "Events" },
              ]}
              value={tab}
              onChange={setTab}
              label="Show"
              className="mr-auto"
            />
            <FilterPill caption="Range" value={range} options={RANGES} onChange={setRange} align="right" />
          </div>
          {tab === "ORDERS" ? (
            listed.length === 0 ? (
              <p className="border-t border-line px-5 py-10 text-center text-[13px] text-gray">No orders in this range.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead className="bg-canvas/70">
                    <tr>
                      <Th>Order</Th>
                      <Th>Customer</Th>
                      <Th>Drop-off</Th>
                      <Th>Delivered at</Th>
                      <Th>Status</Th>
                      <Th className="w-12">
                        <span className="sr-only">Open</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {listed.slice(0, 12).map((o) => (
                      <tr key={o.id} className="border-t border-line">
                        <td className="py-2.5 pl-5 pr-4 text-[13px] font-semibold">{o.reference}</td>
                        <td className="px-4 py-2.5 text-[13px]">{o.customerName || "—"}</td>
                        <td className="max-w-[180px] truncate px-4 py-2.5 text-[13px]">{o.region || o.address || "—"}</td>
                        <td className="px-4 py-2.5 text-[13px]">{o.deliveredAt ? formatTime(o.deliveredAt) : o.eta && o.status === "IN_TRANSIT" ? `ETA ${formatTime(o.eta)}` : "—"}</td>
                        <td className="px-4 py-2.5">
                          <FleetStatus order={o} now={now} />
                        </td>
                        <td className="py-2.5 pl-1 pr-4">
                          <EyeLink to={`/fleet/orders/${o.id}`} label={`Open ${o.reference}`} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : events.length === 0 ? (
            <p className="border-t border-line px-5 py-10 text-center text-[13px] text-gray">No events in this range.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left">
                <thead className="bg-canvas/70">
                  <tr>
                    <Th>Time</Th>
                    <Th>Event</Th>
                    <Th>Place</Th>
                    <Th>Type</Th>
                    <Th className="w-12">
                      <span className="sr-only">Open</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {events.slice(0, 12).map((e) => (
                    <tr key={e.at + e.text} className="border-t border-line">
                      <td className="py-2.5 pl-5 pr-4 text-[13px]">
                        <span className="flex items-center gap-2">
                          <Route size={14} className="text-gray" aria-hidden="true" />
                          {isToday(e.at) ? formatTime(e.at) : new Date(e.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[13px]">{e.text}</td>
                      <td className="max-w-[180px] truncate px-4 py-2.5 text-[13px]">{e.place || "—"}</td>
                      <td className="px-4 py-2.5">
                        <SoftPill tone={e.tone}>{e.type}</SoftPill>
                      </td>
                      <td className="py-2.5 pl-1 pr-4">
                        <EyeLink to={`/fleet/orders/${e.order.id}`} label={`Open ${e.order.reference}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
      <VehicleModal driver={vehicleOpen ? driver : null} onClose={() => setVehicleOpen(false)} />
    </div>
  );
};

export default FleetDriverDetails;
