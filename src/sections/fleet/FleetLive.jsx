import React, { useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ChevronRight, Package, Search, WifiOff } from "lucide-react";
import { useFleetOrders, useFleetRoster } from "../../hooks/useFleet";
import { useLiveChannel, useTick } from "../../hooks/useLiveTracking";
import { ordersOfDriver } from "../../utils/fleet";
import { Panel, PersonAvatar, PillTabs, SoftPill } from "../../components/fleet/FleetKit";
import FleetLiveMap from "../../components/fleet/FleetLiveMap";
import { SkeletonBlock } from "../../components/skeletons/primitives";

const ON_BOARD = ["ASSIGNED", "IN_TRANSIT"];

const seenAgo = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

/** Where a driver stands on the live channel, in words. */
export const liveLabel = (live, now) => {
  if (!live?.location) return { tone: "gray", text: "Not sharing location" };
  const ago = live.lastSeenAt ? ` · ${seenAgo(now - live.lastSeenAt)}` : "";
  return live.status === "STALE" ? { tone: "amber", text: `Signal lost${ago}` } : { tone: "green", text: `Live${ago}` };
};

export const ChannelNote = ({ phase }) => {
  if (phase === "live" || phase === "off") return null;
  const text =
    phase === "denied"
      ? "Live tracking isn't available for this account. Your company needs to be approved."
      : phase === "busy"
        ? "Live tracking is open in too many tabs. Close the extra tabs to see drivers here."
        : phase === "error"
          ? "Can't reach live tracking right now. Retrying…"
          : "Connecting to live tracking…";
  return (
    <p role="status" className="flex items-center gap-2 rounded-xl bg-canvas px-3 py-2 text-[12px] text-gray">
      {phase === "connecting" ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gray" aria-hidden="true" /> : <WifiOff size={13} aria-hidden="true" />}
      {text}
    </p>
  );
};

const TABS = [
  { key: "ALL", label: "All" },
  { key: "LIVE", label: "Sharing" },
  { key: "OFF", label: "Not sharing" },
];

/**
 * Live tracking (FLEET_OWNER): every driver of the company that's sharing a
 * location, live over /fleet-tracking, with the orders each one carries.
 */
const FleetLive = () => {
  const { profile } = useOutletContext() || {};
  const roster = useFleetRoster("APPROVED");
  const { orders } = useFleetOrders();
  const live = useLiveChannel("fleet");
  const now = useTick(true, 5000) + (live.offsetMs || 0);
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState("ALL");
  const [query, setQuery] = useState("");

  // Roster drivers joined with their live entry (keyed by user id), plus any
  // live driver the roster doesn't list yet.
  const drivers = useMemo(() => {
    const list = roster.drivers.map((d) => {
      const id = String(d.userId || d.id);
      const onBoard = ordersOfDriver(d, orders).filter((o) => ON_BOARD.includes(o.status));
      return { id, profileId: d.id, name: d.name, avatar: d.avatar, vehicle: d.vehicleNumber, live: live.drivers[id] || null, orders: onBoard };
    });
    const known = new Set(list.map((d) => d.id));
    Object.values(live.drivers).forEach((l) => !known.has(l.driverId) && list.push({ id: l.driverId, name: "Driver", live: l, orders: [] }));
    return list.sort((a, b) => Number(Boolean(b.live?.location)) - Number(Boolean(a.live?.location)) || b.orders.length - a.orders.length || a.name.localeCompare(b.name));
  }, [roster.drivers, orders, live.drivers]);

  const counts = { ALL: drivers.length, LIVE: drivers.filter((d) => d.live?.location).length, OFF: drivers.filter((d) => !d.live?.location).length };
  const q = query.trim().toLowerCase();
  const shown = drivers.filter((d) => (tab === "ALL" || (tab === "LIVE") === Boolean(d.live?.location)) && (!q || d.name.toLowerCase().includes(q) || d.vehicle?.toLowerCase().includes(q)));
  const selected = drivers.find((d) => d.id === selectedId) || null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(1.5rem,2.2vw,1.85rem)] font-semibold leading-tight tracking-[-0.02em]">Live tracking</h1>
          <p className="text-[13px] text-gray">Where your drivers are right now, and the orders they're carrying.</p>
        </div>
        <SoftPill tone={live.phase === "live" ? "green" : "gray"}>{live.phase === "live" ? `${counts.LIVE} sharing location` : "Not live"}</SoftPill>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <Panel className="flex min-h-0 flex-col p-4 lg:h-[calc(100dvh-190px)] lg:min-h-[520px]">
          <ChannelNote phase={live.phase} />
          <label className="relative mt-3 block">
            <span className="sr-only">Search drivers</span>
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray" aria-hidden="true" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search driver or plate"
              className="h-11 w-full rounded-full border border-line bg-white pl-10 pr-4 text-[13px] outline-none focus:border-black"
            />
          </label>
          <PillTabs tabs={TABS} value={tab} onChange={setTab} counts={counts} label="Drivers" className="mt-3 self-start" />
          {roster.isLoading ? (
            <div className="mt-3 space-y-2">
              {[0, 1, 2, 3].map((i) => (
                <SkeletonBlock key={i} className="h-16" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <p className="mt-6 text-center text-[13px] text-gray">{drivers.length ? "No driver matches." : "No approved drivers yet."}</p>
          ) : (
            <ul className="-mx-1 mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto px-1">
              {shown.map((d) => {
                const status = liveLabel(d.live, now);
                const on = d.id === selectedId;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(on ? null : d.id)}
                      aria-pressed={on}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${on ? "bg-brand-soft" : "hover:bg-canvas"}`}
                    >
                      <PersonAvatar src={d.avatar} name={d.name} size={38} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold">{d.name}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <SoftPill tone={status.tone}>{status.text}</SoftPill>
                          {d.orders.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-gray">
                              <Package size={12} aria-hidden="true" /> {d.orders.length} order{d.orders.length === 1 ? "" : "s"}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel className="relative min-w-0 overflow-hidden">
          <FleetLiveMap
            drivers={drivers}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
            orders={selected ? selected.orders : []}
            country={profile?.country}
            className="h-[440px] lg:h-[calc(100dvh-190px)] lg:min-h-[520px]"
          >
            {counts.LIVE === 0 && live.phase === "live" && !selected && (
              <p className="pointer-events-none absolute left-1/2 top-4 z-[500] -translate-x-1/2 rounded-full bg-white px-4 py-2 text-[12px] shadow-sm">No driver is sharing a location right now</p>
            )}
            {selected && (
              <div className="absolute inset-x-3 top-3 z-[500] flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_4px_16px_rgba(20,20,20,0.12)] sm:left-3 sm:right-auto sm:w-[340px]">
                <PersonAvatar src={selected.avatar} name={selected.name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{selected.name}</p>
                  <p className="truncate text-[11px] text-gray">
                    {[liveLabel(selected.live, now).text, selected.orders.length ? `${selected.orders.length} order${selected.orders.length === 1 ? "" : "s"} on board` : "No active orders"].join(" · ")}
                  </p>
                </div>
                {selected.profileId && (
                  <Link to={`/fleet/drivers/${selected.profileId}`} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-line px-3 text-[12px] font-medium hover:bg-canvas">
                    Details <ChevronRight size={14} aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}
          </FleetLiveMap>
        </Panel>
      </div>
    </div>
  );
};

export default FleetLive;
