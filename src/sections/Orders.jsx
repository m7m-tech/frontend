import React, { useMemo, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Inbox, Plus, Truck } from "lucide-react";
import { useOrders } from "../hooks/useOrders";
import { Button, Card, Dropdown, PageHeader, SearchPill, Tabs } from "../components/ui/kit";
import OrderTable, { ALL_COLUMNS, ordersToCsv } from "../components/orders/OrderTable";
import DispatchTodayModal, { dispatchableOrders } from "../components/orders/DispatchTodayModal";
import { EmptyState, ErrorState, InlineNotice } from "../components/ui/States";
import { SkeletonBlock } from "../components/skeletons/primitives";
import { ORDER_TABS, matchesSearch } from "../utils/orderStatus";
import { startOfDay } from "../utils/insights";

const PAGE_SIZE = 11;
const DAY = 24 * 60 * 60 * 1000;

const RANGES = [
  { value: "all", label: "All time", from: () => null },
  { value: "today", label: "Today", from: () => startOfDay() },
  { value: "7", label: "Last 7 days", from: () => new Date(startOfDay().getTime() - 6 * DAY) },
  { value: "30", label: "Last 30 days", from: () => new Date(startOfDay().getTime() - 29 * DAY) },
  { value: "month", label: "This month", from: () => new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
];

const shortDate = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const rangeLabel = (r) => {
  const from = r.from();
  if (!from) return r.label;
  return `${shortDate(from)} – ${shortDate(new Date())}`;
};

const paymentKey = (p) => {
  if (!p) return null;
  const v = String(p).toUpperCase();
  if (v.includes("CASH") || v.includes("COD") || v.includes("ON_DELIVERY")) return "Cash";
  if (v.includes("PAID") || v.includes("PREPAID") || v.includes("CARD")) return "Paid";
  return null;
};

const download = (name, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
};

const Orders = () => {
  // Fleet owners see GET /fleet/orders here (read-only).
  const { fleet } = useOutletContext();
  const { orders, isLoading, error, data, refetch, complete } = useOrders();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  const [range, setRange] = useState("all");
  const [area, setArea] = useState("all");
  const [payment, setPayment] = useState("all");
  const [columns, setColumns] = useState(ALL_COLUMNS.map((c) => c.key));
  const [page, setPage] = useState(1);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const waitingToday = useMemo(() => dispatchableOrders(orders).today.length, [orders]);

  const tab = ORDER_TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "ALL";
  const setTab = (key) => {
    setPage(1);
    const next = new URLSearchParams(params);
    if (key === "ALL") next.delete("tab");
    else next.set("tab", key);
    setParams(next, { replace: true });
  };

  const areas = useMemo(() => [...new Set(orders.map((o) => o.region).filter(Boolean))].sort(), [orders]);
  const payments = useMemo(() => [...new Set(orders.map((o) => paymentKey(o.payment)).filter(Boolean))], [orders]);

  // Everything except the tab, so tab counts reflect the other filters.
  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    const from = RANGES.find((r) => r.value === range).from();
    return orders.filter(
      (o) =>
        matchesSearch(o, q) &&
        (!from || new Date(o.createdAt) >= from) &&
        (area === "all" || o.region === area) &&
        (payment === "all" || paymentKey(o.payment) === payment)
    );
  }, [orders, query, range, area, payment]);

  const tabs = ORDER_TABS.map((t) => ({ key: t.key, label: t.label, count: base.filter(t.match).length }));
  const filtered = base.filter(ORDER_TABS.find((t) => t.key === tab).match);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const updateQuery = (v) => {
    setQuery(v);
    setPage(1);
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        actions={
          <>
            <SearchPill value={query} onChange={updateQuery} placeholder="Search orders, customers, phone" className="w-full sm:w-[260px]" />
            {!fleet && (
              <Button variant="dark" onClick={() => setDispatchOpen(true)} disabled={isLoading}>
                <Truck size={17} aria-hidden="true" /> Dispatch today's orders
                {waitingToday > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-semibold text-black">{waitingToday}</span>}
              </Button>
            )}
            {!fleet && (
              <Button to="/orders/new">
                <Plus size={17} aria-hidden="true" /> Create order
              </Button>
            )}
          </>
        }
        className="mb-3"
      />

      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-4" />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchPill value={query} onChange={updateQuery} placeholder="Search by order, name or phone" className="w-full sm:w-[260px]" />
        <Dropdown label={rangeLabel(RANGES.find((r) => r.value === range))} value={range} options={RANGES} onChange={(v) => (setRange(v), setPage(1))} />
        <Dropdown
          label={`Area: ${area === "all" ? "All" : area}`}
          value={area}
          options={[{ value: "all", label: "All areas" }, ...areas.map((a) => ({ value: a, label: a }))]}
          onChange={(v) => (setArea(v), setPage(1))}
        />
        <Dropdown
          label={`Payment: ${payment === "all" ? "All" : payment}`}
          value={payment}
          options={[{ value: "all", label: "All" }, ...payments.map((p) => ({ value: p, label: p }))]}
          onChange={(v) => (setPayment(v), setPage(1))}
        />
        <div className="ml-auto flex gap-2">
          <Dropdown
            label="Columns"
            value={columns}
            multiple
            align="right"
            options={ALL_COLUMNS.filter((c) => !c.required).map((c) => ({ value: c.key, label: c.label }))}
            onChange={(next) => setColumns(ALL_COLUMNS.map((c) => c.key).filter((k) => k === "order" || next.includes(k)))}
          />
          <Button variant="outline" onClick={() => download(`routex-orders-${new Date().toISOString().slice(0, 10)}.csv`, ordersToCsv(filtered))} disabled={!filtered.length}>
            Export
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        {!complete && <InlineNotice className="px-5 pt-3">Showing the most recent orders only — the full list couldn't be loaded.</InlineNotice>}
        {isLoading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-14" />
            ))}
          </div>
        ) : error && !data ? (
          <ErrorState title="Unable to load orders." message={error.message} onRetry={refetch} className="min-h-[360px]" />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={orders.length === 0 ? "No orders yet" : "No orders match"}
            description={
              orders.length === 0
                ? fleet
                  ? "Orders your drivers deliver appear here."
                  : "Orders you create, and the ones from WhatsApp, appear here."
                : "Try another tab, date range or search."
            }
            className="min-h-[360px]"
          />
        ) : (
          <>
            <OrderTable orders={rows} columns={columns} linkable={!fleet} />
            <div className="flex items-center justify-end gap-3 border-t border-line px-5 py-3 text-[13px]">
              <button type="button" aria-label="Previous page" disabled={current <= 1} onClick={() => setPage(current - 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-canvas disabled:opacity-30">
                <ChevronLeft size={16} />
              </button>
              <span className="font-semibold" aria-live="polite">
                Page {current} of {pageCount}
              </span>
              <button type="button" aria-label="Next page" disabled={current >= pageCount} onClick={() => setPage(current + 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-canvas disabled:opacity-30">
                <ChevronRight size={16} />
              </button>
            </div>
          </>
        )}
      </Card>

      {!fleet && <DispatchTodayModal open={dispatchOpen} onClose={() => setDispatchOpen(false)} orders={orders} />}
    </div>
  );
};

export default Orders;
