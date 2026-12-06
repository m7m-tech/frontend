import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFleetOrders } from "../../hooks/useFleet";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { FLEET_ORDER_TABS, countTabs, downloadText, etaCell, fleetOrdersCsv, packageText } from "../../utils/fleet";
import { isToday, pct } from "../../utils/format";
import { Button } from "../../components/ui/kit";
import { ErrorState } from "../../components/ui/States";
import { SkeletonBlock } from "../../components/skeletons/primitives";
import { EyeLink, FilterPill, FleetStatus, OrderRef, Pager, Panel, PillTabs, StatCard, Th } from "../../components/fleet/FleetKit";

const PAGE_SIZE = 8;
const DAY = 86400000;

const DATE_OPTIONS = [
  { value: "TODAY", label: "Today", match: (o) => isToday(o.createdAt) },
  { value: "7D", label: "Last 7 days", match: (o, now) => now - new Date(o.createdAt).getTime() < 7 * DAY },
  { value: "30D", label: "Last 30 days", match: (o, now) => now - new Date(o.createdAt).getTime() < 30 * DAY },
  { value: "ALL", label: "All time", match: () => true },
];

const SOURCE_LABELS = { WHATSAPP: "WhatsApp", MANUAL: "Added by hand", API: "API" };
const sourceLabel = (s) => SOURCE_LABELS[s] || (s ? s[0] + s.slice(1).toLowerCase() : "Unknown");

const FleetOrders = () => {
  const [params, setParams] = useSearchParams();
  const { orders, isLoading, error, data, refetch } = useFleetOrders();
  const [now] = useState(() => Date.now());
  const [query, setQuery] = useState("");
  const [driver, setDriver] = useState("ANY");
  const [date, setDate] = useState("TODAY");
  const [source, setSource] = useState("ALL");
  const [page, setPage] = useState(1);
  const searchRef = useRef(null);
  const pick = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  const tab = FLEET_ORDER_TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "ALL";
  const setTab = (key) => {
    setParams(key === "ALL" ? {} : { tab: key }, { replace: true });
    setPage(1);
  };

  useEffect(() => {
    if (params.get("focus") === "search") searchRef.current?.focus();
  }, [params]);

  const dateFilter = DATE_OPTIONS.find((d) => d.value === date);
  const inRange = useMemo(() => orders.filter((o) => dateFilter.match(o, now)), [orders, dateFilter, now]);

  const driverOptions = useMemo(() => {
    const names = [...new Set(orders.map((o) => o.driverName).filter(Boolean))].sort();
    return [{ value: "ANY", label: "Any driver", short: "Any" }, { value: "NONE", label: "Unassigned" }, ...names.map((n) => ({ value: n, label: n }))];
  }, [orders]);
  const sourceOptions = useMemo(() => {
    const list = [...new Set(orders.map((o) => o.source).filter(Boolean))];
    return [{ value: "ALL", label: "All sources", short: "All" }, ...list.map((s) => ({ value: s, label: sourceLabel(s) }))];
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inRange.filter(
      (o) =>
        (driver === "ANY" || (driver === "NONE" ? !o.driverName : o.driverName === driver)) &&
        (source === "ALL" || o.source === source) &&
        (!q || [o.reference, o.customerPhone, o.customerName, o.storeName].some((v) => v && String(v).toLowerCase().includes(q)))
    );
  }, [inRange, driver, source, query]);

  const counts = useMemo(() => countTabs(filtered, now), [filtered, now]);
  const kpi = useMemo(() => countTabs(inRange, now), [inRange, now]);
  const tabDef = FLEET_ORDER_TABS.find((t) => t.key === tab);
  const rows = filtered.filter((o) => tabDef.match(o, now));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const range = date === "TODAY" ? "today" : date === "ALL" ? "in total" : `in the ${dateFilter.label.toLowerCase()}`;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-[clamp(1.6rem,2.4vw,2rem)] font-semibold leading-tight tracking-[-0.02em]">Orders</h1>
          <p className="text-[13px] text-gray">
            {isLoading ? "Loading…" : `${inRange.length} orders ${range} · ${kpi.ACTIVE} active · ${kpi.DELAYED} delayed`}
          </p>
        </div>
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadText(fleetOrdersCsv(rows), `routex-orders-${new Date().toISOString().slice(0, 10)}.csv`)}>
          Export
        </Button>
        <label className="flex h-11 w-full items-center gap-2.5 rounded-full border border-line bg-white px-4 focus-within:border-brand sm:w-[240px]">
          <Search size={17} className="shrink-0 text-gray" aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Order number or phone"
            aria-label="Search by order number or phone"
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-gray/80"
          />
        </label>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total orders" value={isLoading ? null : inRange.length} caption={date === "TODAY" ? "All of today" : dateFilter.label} onClick={() => setTab("ALL")} active={tab === "ALL"} />
        <StatCard label="Active" value={isLoading ? null : kpi.ACTIVE} caption="Waiting or assigned" onClick={() => setTab("ACTIVE")} active={tab === "ACTIVE"} />
        <StatCard label="On the way" value={isLoading ? null : kpi.ON_THE_WAY} caption="With drivers now" onClick={() => setTab("ON_THE_WAY")} active={tab === "ON_THE_WAY"} />
        <StatCard label="Delivered" value={isLoading ? null : kpi.DELIVERED} caption={`${pct(kpi.DELIVERED, inRange.length)}% of ${date === "TODAY" ? "today" : "these orders"}`} onClick={() => setTab("DELIVERED")} active={tab === "DELIVERED"} />
        <StatCard label="Delayed" value={isLoading ? null : kpi.DELAYED} caption="Past their ETA" tone="alert" onClick={() => setTab("DELAYED")} active={tab === "DELAYED"} />
      </div>

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-4 py-4">
          <PillTabs tabs={FLEET_ORDER_TABS} value={tab} onChange={setTab} counts={counts} label="Order status" className="mr-auto" />
          <FilterPill caption="Driver" value={driver} options={driverOptions} onChange={pick(setDriver)} align="right" />
          <FilterPill caption="Date" value={date} options={DATE_OPTIONS} onChange={pick(setDate)} align="right" />
          <FilterPill caption="Source" value={source} options={sourceOptions} onChange={pick(setSource)} align="right" />
        </div>

        {isLoading ? (
          <div className="space-y-2 px-5 pb-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonBlock key={i} className="h-12" />
            ))}
          </div>
        ) : error && !data ? (
          <ErrorState title="Unable to load orders." message={error.message} onRetry={refetch} className="min-h-[300px]" />
        ) : shown.length === 0 ? (
          <div className="border-t border-line px-5 py-14 text-center text-[13px] text-gray">
            {!orders.length ? (
              "Orders that businesses send you will show up here."
            ) : date !== "ALL" && !inRange.length ? (
              <>
                <p>No orders {date === "TODAY" ? "today" : `in the ${dateFilter.label.toLowerCase()}`} yet.</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => pick(setDate)("ALL")}>
                  Show all {orders.length} order{orders.length === 1 ? "" : "s"}
                </Button>
              </>
            ) : (
              "No orders match these filters."
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left">
              <thead className="bg-canvas/70">
                <tr>
                  <Th>Order</Th>
                  <Th>Customer</Th>
                  <Th>Package</Th>
                  <Th>Driver</Th>
                  <Th>ETA</Th>
                  <Th className="text-right">Status</Th>
                  <Th className="w-12">
                    <span className="sr-only">Open</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {shown.map((o) => {
                  const eta = etaCell(o, now);
                  return (
                    <tr key={o.id} className="border-t border-line">
                      <td className="py-2.5 pl-5 pr-4">
                        <OrderRef order={o} to={`/fleet/orders/${o.id}`} />
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-[13px]">{o.customerName || "—"}</p>
                        <p className="text-[11px] text-gray">{o.region || o.customerPhone || ""}</p>
                      </td>
                      <td className="px-4 py-2.5 text-[13px]">{packageText(o)}</td>
                      <td className={`px-4 py-2.5 text-[13px] ${o.driverName ? "" : "text-gray"}`}>{o.driverName || "Unassigned"}</td>
                      <td className={`px-4 py-2.5 text-[13px] font-semibold ${eta.alert ? "text-alert" : eta.muted ? "font-normal" : ""}`}>{eta.text}</td>
                      <td className="px-4 py-2.5 text-right">
                        <FleetStatus order={o} now={now} />
                      </td>
                      <td className="py-2.5 pl-1 pr-4">
                        <EyeLink to={`/fleet/orders/${o.id}`} label={`Open ${o.reference}`} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!isLoading && rows.length > 0 && (
          <Pager page={current} count={pages} onChange={setPage} summary={`Showing ${(current - 1) * PAGE_SIZE + 1}–${Math.min(current * PAGE_SIZE, rows.length)} of ${rows.length} orders`} />
        )}
      </Panel>
    </div>
  );
};

export default FleetOrders;
