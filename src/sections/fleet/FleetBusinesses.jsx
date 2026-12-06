import React, { useMemo, useState } from "react";
import { useFleetOrders } from "../../hooks/useFleet";
import { Store } from "lucide-react";
import { businessesFromOrders, monthCounts, todaysOrders } from "../../utils/fleet";
import { formatCreated, formatNumber } from "../../utils/format";
import { LogoTile } from "../../components/ui/kit";
import { EmptyState, ErrorState } from "../../components/ui/States";
import { SkeletonBlock } from "../../components/skeletons/primitives";
import { Panel, PanelTitle, SoftPill, StatCard, Th } from "../../components/fleet/FleetKit";

const DAY = 86400000;

/**
 * Businesses that send this company orders, read from the orders. The API has
 * no endpoints for business ↔ company links (requests, invites, unlinking),
 * so this page shows who actually sends orders and how many.
 */
const FleetBusinesses = () => {
  const { orders, isLoading, error, data, refetch } = useFleetOrders();
  const [now] = useState(() => Date.now());
  const businesses = useMemo(() => businessesFromOrders(orders), [orders]);
  const today = todaysOrders(orders);
  const deliveredToday = today.filter((o) => o.status === "DELIVERED").length;
  const waiting = orders.filter((o) => ["PENDING", "ASSIGNED"].includes(o.status)).length;
  const month = monthCounts(orders);
  const activeRecently = businesses.filter((b) => now - new Date(b.lastOrderAt).getTime() < 30 * DAY).length;

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-[clamp(1.6rem,2.4vw,2rem)] font-semibold leading-tight tracking-[-0.02em]">Businesses</h1>
        <p className="text-[13px] text-gray">{isLoading ? "Loading…" : `${businesses.length} business${businesses.length === 1 ? "" : "es"} send you orders`}</p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Businesses" value={isLoading ? null : businesses.length} caption={`${activeRecently} ordered in the last 30 days`} />
        <StatCard label="Orders from businesses today" value={isLoading ? null : today.length} caption={`${deliveredToday} delivered so far`} />
        <StatCard label="Waiting for pickup" value={isLoading ? null : waiting} caption="Not picked up yet" />
        <StatCard
          label="Orders this month"
          value={isLoading ? null : formatNumber(month.current)}
          caption={month.change == null ? "No orders last month" : `${month.change >= 0 ? "Up" : "Down"} ${Math.abs(month.change)}% on last month`}
        />
      </div>

      <Panel className="overflow-hidden">
        <PanelTitle className="px-5 pb-3 pt-5" sub="Every business that has sent your company an order.">
          Your businesses
        </PanelTitle>
        {isLoading ? (
          <div className="space-y-2 px-5 pb-5">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonBlock key={i} className="h-12" />
            ))}
          </div>
        ) : error && !data ? (
          <ErrorState title="Unable to load your orders." message={error.message} onRetry={refetch} className="min-h-[300px]" />
        ) : businesses.length === 0 ? (
          <EmptyState icon={Store} title="No businesses yet" description="Businesses appear here once they send your company their first order." className="min-h-[300px]" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead className="bg-canvas/70">
                <tr>
                  <Th>Business</Th>
                  <Th>This month</Th>
                  <Th>Today</Th>
                  <Th>Waiting for pickup</Th>
                  <Th>Status</Th>
                  <Th>Last order</Th>
                </tr>
              </thead>
              <tbody>
                {businesses.map((b) => {
                  const recent = now - new Date(b.lastOrderAt).getTime() < 30 * DAY;
                  return (
                    <tr key={b.key} className="border-t border-line">
                      <td className="py-3 pl-5 pr-4">
                        <div className="flex items-center gap-3">
                          <LogoTile name={b.name} size={34} />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold">{b.name}</p>
                            {b.area && <p className="truncate text-[11px] text-gray">{b.area}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[13px]">
                        {b.month} order{b.month === 1 ? "" : "s"}
                      </td>
                      <td className="px-4 py-3 text-[13px] font-semibold">{b.today}</td>
                      <td className="px-4 py-3 text-[13px]">{b.waiting}</td>
                      <td className="px-4 py-3">
                        <SoftPill tone={recent ? "green" : "gray"}>{recent ? "Active" : "Quiet"}</SoftPill>
                      </td>
                      <td className="py-3 pl-4 pr-5 text-[13px] font-semibold">{formatCreated(b.lastOrderAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default FleetBusinesses;
