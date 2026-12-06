import React, { useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { ArrowRight, FileText, PackageX, Plus, Timer } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useOrders } from "../hooks/useOrders";
import { Button, Card, CardTitle, Dropdown, LimeLink, LogoTile, PageHeader, SearchPill } from "../components/ui/kit";
import { ChartLegend, Delta, LineChart } from "../components/ui/charts";
import OrderTable from "../components/orders/OrderTable";
import { ErrorState } from "../components/ui/States";
import { SkeletonBlock } from "../components/skeletons/primitives";
import { isFailed } from "../utils/orderStatus";
import { change, dailyCounts, dayLabels, deliveredAt, periods, windowMetrics } from "../utils/insights";
import { formatTime, isToday } from "../utils/format";
import { readOnboarding } from "../utils/onboarding";

const plural = (n, one, many) => (n === 1 ? one : many);

const TodoTile = ({ icon: Icon, tone, count, title, link, onClick }) => (
  <button type="button" onClick={onClick} className="flex flex-col rounded-xl border border-line p-4 text-left transition hover:border-black/20 hover:bg-canvas/40">
    <div className="flex items-center gap-3">
      <span className={`grid h-9 w-9 place-items-center rounded-[10px] ${tone}`}>
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span className="text-[28px] font-semibold leading-none text-black">{count}</span>
    </div>
    <p className="mt-3 text-sm font-semibold leading-snug text-black">{title}</p>
    <p className="mt-auto flex items-center gap-1 pt-3 text-xs text-gray">
      {link} <ArrowRight size={12} aria-hidden="true" />
    </p>
  </button>
);

const PERIOD_OPTIONS = [
  { value: 7, label: "Last 7 days" },
  { value: 14, label: "Last 14 days" },
  { value: 28, label: "Last 28 days" },
];

const StatRow = ({ label, value, delta }) => (
  <div className="flex items-center justify-between gap-3 py-1.5 text-[13px]">
    <span className="text-black">{label}</span>
    <span className="flex items-center gap-2">
      <span className="font-semibold text-black">{value ?? "—"}</span>
      {delta}
    </span>
  </div>
);

const Performance = ({ orders }) => {
  const [days, setDays] = useState(7);
  const p = periods(days);
  const now = windowMetrics(orders, p.start, p.end);
  const before = windowMetrics(orders, p.prevStart, p.prevEnd);
  const current = dailyCounts(orders, p.start, days, deliveredAt);
  const previous = dailyCounts(orders, p.prevStart, days, deliveredAt);
  const labels = dayLabels(p.start, days, days <= 7 ? "weekday" : "date");
  const deltaPct = change(now.delivered, before.delivered);
  const timeDelta = now.avgToDoor !== null && before.avgToDoor !== null ? now.avgToDoor - before.avgToDoor : null;

  return (
    <Card className="p-5">
      <CardTitle action={<Dropdown label={PERIOD_OPTIONS.find((o) => o.value === days).label} value={days} options={PERIOD_OPTIONS} onChange={setDays} align="right" className="[&>button]:h-9" />}>
        Performance
      </CardTitle>
      <p className="mt-3 text-[13px] text-gray">Orders delivered</p>
      <div className="flex items-baseline gap-2">
        <span className="text-[34px] font-semibold leading-tight text-black">{now.delivered}</span>
        {deltaPct !== null && (
          <span className="text-xs">
            <Delta value={deltaPct} /> <span className="text-brand-ink">vs previous {days} days</span>
          </span>
        )}
      </div>
      <div className="mt-2">
        <LineChart current={current} previous={previous} labels={labels} height={170} annotatePeak tooltipTitle={(i) => labels[i]} />
        <ChartLegend current={days === 7 ? "This week" : `Last ${days} days`} previous={days === 7 ? "Previous week" : "Period before"} />
      </div>
      <div className="mt-3 border-t border-line pt-2">
        <StatRow label="Delivered on the first try" value={now.firstTry !== null ? `${now.firstTry}%` : null} />
        <StatRow
          label="Average time to the door"
          value={now.avgToDoor !== null ? `${now.avgToDoor} min` : null}
          delta={timeDelta !== null && <Delta value={timeDelta} suffix=" min" goodWhenUp={false} />}
        />
        <StatRow label="Couldn't deliver" value={now.failed} delta={<Delta value={now.failed - before.failed} suffix="" goodWhenUp={false} />} />
      </div>
      <LimeLink to="/insights" className="mt-2 inline-flex items-center gap-1">
        See insights <ArrowRight size={13} />
      </LimeLink>
    </Card>
  );
};

const UpcomingPickups = ({ orders }) => {
  const assigned = orders.filter((o) => o.status === "ASSIGNED");
  const pending = orders.filter((o) => o.status === "PENDING");
  const rows = [
    assigned.length && {
      key: "assigned",
      top: "Today",
      bottom: formatTime(assigned[assigned.length - 1].assignedAt || assigned[assigned.length - 1].createdAt),
      title: `${assigned.length} ${plural(assigned.length, "order", "orders")}`,
      detail: assigned[0].partnerName ? `${assigned[0].partnerName} driver at your shop` : "A driver is coming to your shop",
    },
    pending.length && {
      key: "pending",
      top: pending.every((o) => isToday(o.createdAt)) ? "Today" : "Open",
      bottom: formatTime(pending[pending.length - 1].createdAt),
      title: `${pending.length} to check`,
      detail: "Waiting for a driver to accept them",
    },
  ].filter(Boolean);

  return (
    <Card className="p-5">
      <CardTitle action={<LimeLink to="/calendar">Calendar</LimeLink>}>Upcoming pickups</CardTitle>
      {rows.length === 0 ? (
        <p className="mt-4 text-[13px] text-gray">No pickups waiting. New orders will show up here.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-canvas text-center leading-tight">
                <span className="text-[10px] uppercase text-gray">{r.top}</span>
                <span className="text-[13px] font-semibold">{r.bottom}</span>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-black">{r.title}</span>
                <span className="block truncate text-xs text-gray">{r.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};

const Home = () => {
  const navigate = useNavigate();
  const { profile } = useOutletContext();
  const { user } = useAuth();
  const { orders, isLoading, error, data, refetch } = useOrders();
  const [query, setQuery] = useState("");
  const onboarding = readOnboarding(user?.email);

  const todo = useMemo(
    () => ({
      failed: orders.filter(isFailed).length,
      waiting: orders.filter((o) => o.status === "PENDING" || o.status === "ASSIGNED").length,
      review: orders.filter((o) => o.status === "NEEDS_REVIEW").length,
    }),
    [orders]
  );

  const subtitle = [onboarding.sells?.length ? onboarding.sells.join(", ") : null, profile.address || profile.city || onboarding.pickupAddress]
    .filter(Boolean)
    .join(" · ");

  return (
    <div>
      <PageHeader
        title="Home"
        actions={
          <SearchPill
            value={query}
            onChange={setQuery}
            onSubmit={(q) => navigate(q.trim() ? `/orders?q=${encodeURIComponent(q.trim())}` : "/orders")}
            placeholder="Search orders, customers, phone"
            className="w-full sm:w-[300px]"
          />
        }
      />

      <Card className="mb-5 flex flex-wrap items-center gap-4 p-5">
        <LogoTile src={profile.logo} name={profile.name} size={56} />
        <div className="mr-auto min-w-0">
          <h2 className="truncate text-[22px] font-semibold tracking-[-0.01em] text-black">{profile.name || "Your business"}</h2>
          {subtitle && <p className="truncate text-[13px] text-gray">{subtitle}</p>}
        </div>
        <Button to="/orders/new">
          <Plus size={17} aria-hidden="true" /> Create order
        </Button>
      </Card>

      {error && !data ? (
        <Card>
          <ErrorState title="Unable to load your orders." message={error.message} onRetry={refetch} className="min-h-[320px]" />
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex min-w-0 flex-col gap-5">
            <Card className="p-5">
              <CardTitle action={<LimeLink to="/orders">See all</LimeLink>}>To-do list</CardTitle>
              {isLoading ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <SkeletonBlock key={i} className="h-[120px] rounded-xl" />
                  ))}
                </div>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <TodoTile
                    icon={PackageX}
                    tone="bg-alert-soft text-alert"
                    count={todo.failed}
                    title={plural(todo.failed, "Order couldn't be delivered", "Orders couldn't be delivered")}
                    link="See what happened"
                    onClick={() => navigate("/orders?tab=FAILED")}
                  />
                  <TodoTile
                    icon={Timer}
                    tone="bg-st-amber-soft text-st-amber"
                    count={todo.waiting}
                    title={plural(todo.waiting, "Order waiting for pickup", "Orders waiting for pickup")}
                    link="See the orders"
                    onClick={() => navigate("/orders?tab=WAITING")}
                  />
                  <TodoTile
                    icon={FileText}
                    tone="bg-canvas text-black"
                    count={todo.review}
                    title={plural(todo.review, "Order needs a detail", "Orders need a detail")}
                    link="Add the missing info"
                    onClick={() => navigate("/orders?tab=NEEDS_REVIEW")}
                  />
                </div>
              )}
            </Card>

            <Card className="overflow-hidden">
              <CardTitle action={<LimeLink to="/orders">See all</LimeLink>} className="px-5 pb-3 pt-5">
                Recent orders
              </CardTitle>
              {isLoading ? (
                <div className="space-y-2 px-5 pb-5">
                  {[0, 1, 2, 3].map((i) => (
                    <SkeletonBlock key={i} className="h-14" />
                  ))}
                </div>
              ) : orders.length === 0 ? (
                <div className="flex flex-col items-center gap-3 border-t border-line px-6 py-12 text-center">
                  <p className="text-sm font-medium">No orders yet</p>
                  <p className="max-w-xs text-[13px] text-gray">Orders you create, and the ones that come in from WhatsApp, show up here.</p>
                  <Button to="/orders/new" size="sm">
                    <Plus size={15} /> Create order
                  </Button>
                </div>
              ) : (
                <OrderTable orders={orders.slice(0, 6)} columns={["order", "status", "delivery", "total"]} compact />
              )}
            </Card>
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            {isLoading ? <SkeletonBlock className="h-[420px] rounded-2xl" /> : <Performance orders={orders} />}
            {!isLoading && <UpcomingPickups orders={orders} />}
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;
