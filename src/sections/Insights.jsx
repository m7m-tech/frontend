import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useOrders } from "../hooks/useOrders";
import { Button, Card, CardTitle, Dropdown, LimeLink, PageHeader, SubNav } from "../components/ui/kit";
import { BarList, ChartLegend, Delta, LineChart } from "../components/ui/charts";
import { ErrorState } from "../components/ui/States";
import { SkeletonBlock } from "../components/skeletons/primitives";
import { isFailed } from "../utils/orderStatus";
import { areaOf, change, customerKey, dailyCounts, dayLabels, deliveredAt, periods, topGroups, weekdayOf, windowMetrics } from "../utils/insights";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "orders", label: "Orders" },
  { key: "deliveries", label: "Deliveries" },
  { key: "customers", label: "Customers" },
];

const RANGE_OPTIONS = [7, 28, 90];
const short = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// Daily series for the KPIs that have one.
const SERIES = {
  created: { unit: "orders", dateOf: (o) => o.createdAt },
  sent: { unit: "sent", dateOf: (o) => (o.status !== "CANCELLED" ? o.createdAt : null) },
  delivered: { unit: "delivered", dateOf: deliveredAt },
  failed: { unit: "not delivered", dateOf: (o) => (isFailed(o) ? o.updatedAt : null) },
  cancelled: { unit: "cancelled", dateOf: (o) => (o.status === "CANCELLED" ? o.createdAt : null) },
  newCustomers: { unit: "new customers" },
};

const readDraftCount = () => {
  try {
    return localStorage.getItem("routex-order-draft") ? 1 : 0;
  } catch {
    return 0;
  }
};

// First order date per customer, used for "new customers" counts.
const firstOrderDates = (orders) => {
  const first = new Map();
  for (const o of orders) {
    const k = customerKey(o);
    if (!k || !o.createdAt) continue;
    const t = new Date(o.createdAt).getTime();
    if (!first.has(k) || t < first.get(k)) first.set(k, t);
  }
  return first;
};

const Kpi = ({ label, value, delta, selected, onSelect, selectable }) => (
  <button
    type="button"
    onClick={onSelect}
    disabled={!selectable}
    aria-pressed={selected}
    className={`rounded-xl border p-4 text-left transition ${selected ? "border-brand bg-brand-soft" : "border-line bg-white"} ${selectable ? "hover:border-brand/60" : "cursor-default"}`}
  >
    <p className="text-[13px] text-black/80">{label}</p>
    <p className="mt-1 flex items-baseline gap-2">
      <span className="text-[28px] font-semibold leading-none text-black">{value ?? "—"}</span>
      {delta}
    </p>
  </button>
);

const Insights = () => {
  const { orders, isLoading, error, data, refetch } = useOrders();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === params.get("view")) ? params.get("view") : "overview";
  const [days, setDays] = useState(28);
  const [selected, setSelected] = useState({});

  const p = periods(days);
  // Cheap to compute, so recomputed per render (the window moves with the clock).
  const now = windowMetrics(orders, p.start, p.end);
  const before = windowMetrics(orders, p.prevStart, p.prevEnd);
  const firsts = useMemo(() => firstOrderDates(orders), [orders]);
  const newIn = (from, to) => [...firsts.values()].filter((t) => t >= from.getTime() && t < to.getTime()).length;

  const pctDelta = (a, b) => <Delta value={change(a, b)} />;
  const absDelta = (a, b, goodWhenUp = true, suffix = "") => (a === null || b === null ? null : <Delta value={a - b} suffix={suffix} goodWhenUp={goodWhenUp} />);

  const views = {
    overview: {
      kpis: [
        { key: "sent", label: "Orders sent", value: now.sent, delta: pctDelta(now.sent, before.sent) },
        { key: "delivered", label: "Delivered", value: now.delivered, delta: pctDelta(now.delivered, before.delivered) },
        { key: "firstTry", label: "Delivered on the first try", value: now.firstTry !== null ? `${now.firstTry}%` : null },
        { key: "avgToDoor", label: "Average time to the door", value: now.avgToDoor !== null ? `${now.avgToDoor} min` : null, delta: absDelta(now.avgToDoor, before.avgToDoor, false, " min") },
      ],
      defaultSeries: "delivered",
      left: { title: "Where your orders go", meta: "Top areas", rows: topGroups(now.createdOrders, areaOf), tone: "lime" },
      right: {
        title: "Why some weren't delivered",
        meta: `${now.failed + now.cancelled} orders`,
        rows: topGroups([...now.failedOrders, ...now.createdOrders.filter((o) => o.status === "CANCELLED")], (o) => o.reason || (o.status === "CANCELLED" ? "Cancelled, no reason given" : "No reason given")),
        tone: "red",
        format: (r) => r.value,
      },
    },
    orders: {
      kpis: [
        { key: "created", label: "Orders created", value: now.created, delta: pctDelta(now.created, before.created) },
        { key: "sent", label: "Sent to company", value: now.sent, delta: pctDelta(now.sent, before.sent) },
        {
          key: "drafts",
          label: "Still drafts",
          value: readDraftCount(),
          delta: <span className="text-xs text-gray">{orders.filter((o) => o.status === "NEEDS_REVIEW").length} need a look</span>,
        },
        { key: "cancelled", label: "Cancelled before pickup", value: now.cancelled, delta: absDelta(now.cancelled, before.cancelled, false) },
      ],
      defaultSeries: "created",
      left: {
        title: "How customers pay",
        meta: `${now.created} orders`,
        rows: topGroups(now.createdOrders, (o) => (o.payment ? (/CASH|COD|DELIVERY/i.test(o.payment) ? "Cash on delivery" : "Already paid") : null)),
        tone: "lime",
        empty: "Payment method isn't reported for these orders.",
      },
      right: { title: "Busiest days", meta: "this period", rows: topGroups(now.createdOrders, weekdayOf, 4), tone: "red", format: (r) => r.value },
    },
    deliveries: {
      kpis: [
        { key: "delivered", label: "Delivered", value: now.delivered, delta: pctDelta(now.delivered, before.delivered) },
        { key: "firstTry", label: "Delivered on the first try", value: now.firstTry !== null ? `${now.firstTry}%` : null },
        { key: "avgToDoor", label: "Average time to the door", value: now.avgToDoor !== null ? `${now.avgToDoor} min` : null, delta: absDelta(now.avgToDoor, before.avgToDoor, false, " min") },
        { key: "failed", label: "Couldn't deliver", value: now.failed, delta: absDelta(now.failed, before.failed, false) },
      ],
      defaultSeries: "delivered",
      left: (() => {
        const total = now.delivered + now.failed;
        const rows = [
          { label: "Delivered", value: now.delivered },
          { label: "Couldn't deliver", value: now.failed },
        ].map((r) => ({ ...r, share: total ? Math.round((r.value / total) * 100) : 0 }));
        return { title: "Delivery outcome", meta: `${total} orders`, rows: total ? rows : [], tone: "lime" };
      })(),
      right: {
        title: "Why some weren't delivered",
        meta: `${now.failed} orders`,
        rows: topGroups(now.failedOrders, (o) => o.reason || "No reason given"),
        tone: "red",
        format: (r) => r.value,
      },
    },
    customers: {
      kpis: [
        { key: "customers", label: "Customers served", value: now.customers, delta: pctDelta(now.customers, before.customers) },
        { key: "repeat", label: "Repeat customers", value: now.repeatCustomers, delta: pctDelta(now.repeatCustomers, before.repeatCustomers) },
        { key: "newCustomers", label: "New this period", value: newIn(p.start, p.end), delta: pctDelta(newIn(p.start, p.end), newIn(p.prevStart, p.prevEnd)) },
        {
          key: "perCustomer",
          label: "Orders per customer",
          value: now.customers ? (now.created / now.customers).toFixed(1) : null,
        },
      ],
      defaultSeries: "newCustomers",
      left: { title: "Top customers", meta: "by orders", rows: topGroups(now.createdOrders, customerKey), tone: "lime", format: (r) => `${r.value} orders` },
      right: (() => {
        const oneTime = now.customers - now.repeatCustomers;
        const rows = [
          { label: "One-time customers", value: oneTime },
          { label: "Repeat customers", value: now.repeatCustomers },
        ].map((r) => ({ ...r, share: now.customers ? Math.round((r.value / now.customers) * 100) : 0 }));
        return { title: "Repeat vs one-time", meta: `${now.customers} customers`, rows: now.customers ? rows : [], tone: "red" };
      })(),
    },
  };

  const view = views[tab];
  const chosen = selected[tab] && SERIES[selected[tab]] ? selected[tab] : view.defaultSeries;
  const series = SERIES[chosen];

  const seriesFor = (from) => {
    if (chosen === "newCustomers") {
      const counts = Array(days).fill(0);
      for (const t of firsts.values()) {
        const idx = Math.floor((t - from.getTime()) / 86400000);
        if (idx >= 0 && idx < days) counts[idx] += 1;
      }
      return counts;
    }
    return dailyCounts(orders, from, days, series.dateOf);
  };
  const current = seriesFor(p.start);
  const previous = seriesFor(p.prevStart);
  const labels = dayLabels(p.start, days, "date");
  const rangeText = `${short(p.start)} – ${short(new Date(p.end.getTime() - 1))}`;
  const prevText = `${short(p.prevStart)} – ${short(new Date(p.prevEnd.getTime() - 1))}`;
  const chosenLabel = view.kpis.find((k) => k.key === chosen)?.label || "Delivered";

  const exportCsv = () => {
    const rows = [["Metric", `Value (${rangeText})`], ...view.kpis.map((k) => [k.label, k.value ?? ""])];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: `routex-insights-${tab}.csv` }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader title="Insights" />
      <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
        <SubNav items={TABS} value={tab} onChange={(key) => setParams(key === "overview" ? {} : { view: key }, { replace: true })} className="no-scrollbar overflow-x-auto lg:overflow-visible" />

        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="mr-auto">
              <h2 className="text-xl font-semibold">{TABS.find((t) => t.key === tab).label}</h2>
              <p className="text-xs text-gray">Compared with the {days} days before</p>
            </div>
            <Dropdown
              label={`Last ${days} days: ${rangeText}`}
              value={days}
              options={RANGE_OPTIONS.map((d) => ({ value: d, label: `Last ${d} days` }))}
              onChange={setDays}
              align="right"
            />
            <Button variant="outline" onClick={exportCsv} disabled={isLoading}>
              Export
            </Button>
          </div>

          {isLoading ? (
            <SkeletonBlock className="h-[520px] rounded-2xl" />
          ) : error && !data ? (
            <Card>
              <ErrorState title="Unable to load your orders." message={error.message} onRetry={refetch} className="min-h-[360px]" />
            </Card>
          ) : (
            <>
              <Card className="p-5">
                <CardTitle action={<LimeLink to="/orders">See orders</LimeLink>}>Results</CardTitle>
                <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
                  {view.kpis.map((k) => (
                    <Kpi
                      key={k.key}
                      label={k.label}
                      value={k.value}
                      delta={k.delta}
                      selectable={Boolean(SERIES[k.key])}
                      selected={k.key === chosen}
                      onSelect={() => setSelected((s) => ({ ...s, [tab]: k.key }))}
                    />
                  ))}
                </div>
                <div className="mt-5">
                  <LineChart
                    current={current}
                    previous={previous}
                    labels={labels}
                    height={220}
                    unit={series.unit}
                    annotatePeak
                    tooltipTitle={(i) => labels[i]}
                    tooltipCompare={(i, v) => `${v} the ${days} days before`}
                  />
                  <ChartLegend current={`${chosenLabel} · ${rangeText}`} previous={prevText} />
                </div>
              </Card>

              <div className="mt-5 grid gap-5 md:grid-cols-2">
                {[view.left, view.right].map((c) => (
                  <Card key={c.title} className="p-5">
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="text-[15px] font-semibold">{c.title}</h3>
                      <span className="text-xs text-gray">{c.meta}</span>
                    </div>
                    <BarList rows={c.rows} tone={c.tone} format={c.format} empty={c.empty} />
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Insights;
