import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useOrders } from "../hooks/useOrders";
import { Card, Dropdown, PageHeader } from "../components/ui/kit";
import { SkeletonBlock } from "../components/skeletons/primitives";
import { isFailed } from "../utils/orderStatus";
import { formatTime } from "../utils/format";

const DAY = 86400000;
const HOUR_PX = 48;

const startOfWeek = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay()); // Sunday
  return x;
};

// Card style per order status (design: blue pickup, green delivery, violet
// assigned, amber return / attention, dashed grey pending).
const EVENT_STYLE = {
  ASSIGNED: { label: "Assigned", cls: "bg-st-violet-soft text-st-violet border-st-violet/20" },
  IN_TRANSIT: { label: "Delivery", cls: "bg-st-green-soft text-st-green border-st-green/20" },
  DELIVERED: { label: "Delivered", cls: "bg-st-blue-soft text-st-blue border-st-blue/20" },
  NEEDS_REVIEW: { label: "Needs a look", cls: "bg-st-amber-soft text-st-amber border-st-amber/30" },
  FAILED: { label: "Couldn't deliver", cls: "bg-alert-soft text-alert border-alert/20" },
  PENDING: { label: "Pending", cls: "bg-canvas text-gray border-dashed border-gray/40" },
};

const styleOf = (o) => (isFailed(o) ? EVENT_STYLE.FAILED : EVENT_STYLE[o.status] || EVENT_STYLE.PENDING);

/** Events for the week, with overlapping ones split into side-by-side lanes. */
const layoutDay = (events) => {
  const sorted = [...events].sort((a, b) => a.start - b.start);
  const lanes = [];
  for (const ev of sorted) {
    const lane = lanes.findIndex((end) => end <= ev.start);
    ev.lane = lane === -1 ? lanes.length : lane;
    lanes[ev.lane] = ev.end;
  }
  return sorted.map((ev) => ({ ...ev, lanes: lanes.length }));
};

const Calendar = () => {
  const navigate = useNavigate();
  const { orders, isLoading } = useOrders();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const today = new Date().toDateString();

  const events = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "CANCELLED" && o.createdAt)
        .map((o) => {
          const start = new Date(o.pickedUpAt || o.assignedAt || o.createdAt).getTime();
          const endAt = o.deliveredAt ? new Date(o.deliveredAt).getTime() : start + 60 * 60000;
          return { order: o, start, end: Math.max(endAt, start + 45 * 60000) };
        })
        .filter((e) => e.start >= weekStart.getTime() && e.start < weekStart.getTime() + 7 * DAY),
    [orders, weekStart]
  );

  // Show 8 AM – 6 PM, widened to fit any order outside it.
  const hours = events.map((e) => new Date(e.start).getHours());
  const firstHour = Math.min(8, ...hours);
  const lastHour = Math.max(18, ...events.map((e) => Math.min(23, new Date(e.end).getHours() + 1)));
  const rows = Array.from({ length: lastHour - firstHour + 1 }, (_, i) => firstHour + i);

  const days = Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * DAY));
  const byDay = days.map((d) => layoutDay(events.filter((e) => new Date(e.start).toDateString() === d.toDateString())));
  const rangeLabel = `${days[0].toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} - ${days[6].toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}`;

  return (
    <div>
      <PageHeader back="/dashboard" title="Calendar" subtitle="Pickups and deliveries this week" className="mt-6" />
      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <Dropdown label="Weekly" value="weekly" options={[{ value: "weekly", label: "Weekly" }]} onChange={() => {}} className="[&>button]:h-9" />
          <div className="flex items-center gap-2 text-[13px]">
            <button type="button" aria-label="Previous week" onClick={() => setWeekStart(new Date(weekStart.getTime() - 7 * DAY))} className="grid h-8 w-8 place-items-center rounded-lg border border-line hover:bg-canvas">
              <ChevronLeft size={15} />
            </button>
            <span className="min-w-[180px] text-center font-medium">{rangeLabel}</span>
            <button type="button" aria-label="Next week" onClick={() => setWeekStart(new Date(weekStart.getTime() + 7 * DAY))} className="grid h-8 w-8 place-items-center rounded-lg border border-line hover:bg-canvas">
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {isLoading ? (
          <SkeletonBlock className="h-[520px] rounded-xl" />
        ) : (
          <div className="overflow-x-auto">
            <div className="grid min-w-[760px] grid-cols-[56px_repeat(7,minmax(0,1fr))]">
              <div />
              {days.map((d) => {
                const isToday = d.toDateString() === today;
                return (
                  <div key={d.toISOString()} className={`border-b border-line py-2 text-center ${isToday ? "border-t-2 border-t-brand bg-brand-soft" : ""}`}>
                    <p className={`text-[10px] font-semibold uppercase ${isToday ? "text-brand-ink" : "text-gray"}`}>{d.toLocaleDateString("en-US", { weekday: "short" })}</p>
                    <p className="text-sm font-semibold">{d.getDate()}</p>
                  </div>
                );
              })}

              <div className="relative" style={{ height: rows.length * HOUR_PX }}>
                {rows.map((h, i) => (
                  <span key={h} className="absolute right-2 -translate-y-1/2 text-[10px] text-gray" style={{ top: i * HOUR_PX }}>
                    {h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`}
                  </span>
                ))}
              </div>
              {days.map((d, di) => (
                <div
                  key={d.toISOString()}
                  className={`relative border-l border-line ${d.toDateString() === today ? "bg-brand-soft/70" : ""}`}
                  style={{ height: rows.length * HOUR_PX, backgroundImage: `repeating-linear-gradient(to bottom, var(--color-line) 0 1px, transparent 1px ${HOUR_PX}px)` }}
                >
                  {byDay[di].map((ev) => {
                    const s = new Date(ev.start);
                    const top = (s.getHours() - firstHour + s.getMinutes() / 60) * HOUR_PX;
                    const height = Math.max(40, ((ev.end - ev.start) / 3600000) * HOUR_PX - 4);
                    const style = styleOf(ev.order);
                    return (
                      <button
                        key={ev.order.id}
                        type="button"
                        onClick={() => navigate(`/orders/${ev.order.id}`)}
                        className={`absolute overflow-hidden rounded-lg border p-1.5 text-left text-[10px] leading-tight transition hover:shadow-md ${style.cls}`}
                        style={{ top, height, left: `calc(${(ev.lane / ev.lanes) * 100}% + 3px)`, width: `calc(${100 / ev.lanes}% - 6px)` }}
                        title={`${ev.order.reference} · ${ev.order.customerName || ""}`}
                      >
                        <span className="block font-semibold">
                          {style.label} {ev.order.reference}
                        </span>
                        <span className="block truncate text-[11px] font-semibold text-black">{ev.order.customerName || "Customer"}</span>
                        <span className="block text-gray">
                          {formatTime(ev.start)} – {formatTime(ev.end)}
                        </span>
                        {ev.order.driverName && <span className="mt-1 block truncate text-gray">{ev.order.driverName}</span>}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            {events.length === 0 && <p className="py-4 text-center text-[13px] text-gray">No pickups or deliveries this week.</p>}
          </div>
        )}
      </Card>
    </div>
  );
};

export default Calendar;
