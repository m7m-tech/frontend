import React, { useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Check, Search, Send, Users, X } from "lucide-react";
import { useDriverStatus, useFleetOrders, useFleetRoster } from "../../hooks/useFleet";
import { driverActivity, lastActivityAt } from "../../utils/fleet";
import { timeAgo } from "../../utils/format";
import { VEHICLE_TYPES, vehicleLabel } from "../../utils/roles";
import { EmptyState, ErrorState } from "../../components/ui/States";
import { SkeletonBlock } from "../../components/skeletons/primitives";
import InviteCodeCard, { shareInvite } from "../../components/fleet/InviteCodeCard";
import { RejectDialog } from "../../components/fleet/DriverDialogs";
import { EyeLink, FilterPill, Pager, Panel, PersonAvatar, SoftPill, StatCard, Th } from "../../components/fleet/FleetKit";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  { value: "ANY", label: "Any status", short: "Any" },
  { value: "DELIVERING", label: "Delivering" },
  { value: "PICKING_UP", label: "Picking up" },
  { value: "FREE", label: "No active order" },
];
const VEHICLE_OPTIONS = [{ value: "ALL", label: "All vehicles", short: "All" }, ...VEHICLE_TYPES.map((v) => ({ value: v, label: vehicleLabel(v) })), { value: "NONE", label: "Not set" }];

const JoinRequests = ({ requests, loading, onReject }) => {
  const approve = useDriverStatus();
  const [all, setAll] = useState(false);
  const list = all ? requests : requests.slice(0, 4);
  return (
    <Panel className="p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">Join requests</h2>
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-black px-1.5 text-[11px] font-semibold text-white">{requests.length}</span>
        {requests.length > 4 && (
          <button type="button" onClick={() => setAll((v) => !v)} className="ml-auto text-[12px] font-semibold hover:underline">
            {all ? "Show less" : "View all"}
          </button>
        )}
      </div>
      {approve.error && <p role="alert" className="mt-2 text-[12px] text-alert">{approve.error}</p>}
      {loading ? (
        <SkeletonBlock className="mt-4 h-32" />
      ) : requests.length === 0 ? (
        <p className="mt-4 text-[13px] text-gray">No drivers waiting. Share your invite code to grow your fleet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {list.map((d) => (
            <li key={d.id} className="flex items-center gap-2 py-3">
              <PersonAvatar src={d.avatar} name={d.name} size={30} />
              <div className="mr-auto min-w-0 pl-1">
                <p className="truncate text-[13px] font-semibold">{d.name}</p>
                <p className="truncate text-[11px] text-gray">{d.vehicleType ? [vehicleLabel(d.vehicleType), d.vehicleNumber].filter(Boolean).join(" · ") : d.phone || d.email || "—"}</p>
              </div>
              <button
                type="button"
                onClick={() => onReject(d)}
                aria-label={`Reject ${d.name}`}
                title="Reject"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-alert text-white hover:brightness-95"
              >
                <X size={15} />
              </button>
              <button
                type="button"
                disabled={approve.pending}
                onClick={() => approve.mutate({ driverId: d.id, status: "APPROVED" })}
                className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-brand px-3 text-[12px] font-semibold text-black hover:bg-secondary disabled:opacity-50"
              >
                <Check size={13} /> Approve
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
};

const FleetDrivers = () => {
  const { profile, joinCode } = useOutletContext();
  const roster = useFleetRoster("APPROVED");
  const pending = useFleetRoster("PENDING");
  const { orders } = useFleetOrders();
  const [now] = useState(() => Date.now());
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ANY");
  const [vehicle, setVehicle] = useState("ALL");
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState(null);
  const [shared, setShared] = useState("");

  const rows = useMemo(
    () => roster.drivers.map((d) => ({ ...d, activity: driverActivity(d, orders), lastAt: lastActivityAt(d, orders) })),
    [roster.drivers, orders]
  );
  const counts = useMemo(() => rows.reduce((c, r) => ({ ...c, [r.activity.key]: (c[r.activity.key] || 0) + 1 }), {}), [rows]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (d) =>
        (status === "ANY" || d.activity.key === status) &&
        (vehicle === "ALL" || (vehicle === "NONE" ? !d.vehicleType : d.vehicleType === vehicle)) &&
        (!q || [d.name, d.phone, d.email, d.vehicleNumber].some((v) => v && String(v).toLowerCase().includes(q)))
    );
  }, [rows, status, vehicle, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const loading = roster.isLoading;

  const pick = (fn) => (v) => {
    fn(v);
    setPage(1);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-[clamp(1.6rem,2.4vw,2rem)] font-semibold leading-tight tracking-[-0.02em]">Drivers</h1>
          <p className="text-[13px] text-gray">
            {loading ? "Loading…" : `${rows.length} driver${rows.length === 1 ? "" : "s"} · ${(counts.DELIVERING || 0) + (counts.PICKING_UP || 0)} with an order now · ${pending.drivers.length} join request${pending.drivers.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <label className="flex h-11 w-full items-center gap-2.5 rounded-full border border-line bg-white px-4 focus-within:border-brand sm:w-[240px]">
          <Search size={17} className="shrink-0 text-gray" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => pick(setQuery)(e.target.value)}
            placeholder="Name, phone or plate"
            aria-label="Search drivers"
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-gray/80"
          />
        </label>
        <button
          type="button"
          disabled={!joinCode.code || !joinCode.enabled}
          onClick={async () => {
            if ((await shareInvite(profile.name, joinCode.code)) === "copied") {
              setShared("Invite message copied — paste it to a driver.");
              setTimeout(() => setShared(""), 2500);
            }
          }}
          className="flex h-11 items-center gap-2 rounded-full bg-black px-5 text-[13px] font-medium text-white hover:bg-deep disabled:opacity-50"
        >
          <Send size={15} /> Invite drivers
        </button>
      </div>
      {shared && (
        <p role="status" className="mb-3 rounded-xl bg-brand-soft px-4 py-2 text-[13px] text-brand-ink">
          {shared}
        </p>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="In your fleet" dot="bg-brand" value={loading ? null : rows.length} caption="Approved drivers" onClick={() => pick(setStatus)("ANY")} active={status === "ANY"} />
        <StatCard label="Delivering" dot="bg-st-green" value={loading ? null : counts.DELIVERING || 0} caption="On the way now" onClick={() => pick(setStatus)("DELIVERING")} active={status === "DELIVERING"} />
        <StatCard label="Picking up" dot="bg-st-blue" value={loading ? null : counts.PICKING_UP || 0} caption="Assigned an order" onClick={() => pick(setStatus)("PICKING_UP")} active={status === "PICKING_UP"} />
        <StatCard label="No active order" dot="bg-gray" value={loading ? null : counts.FREE || 0} caption="Free for a new order" onClick={() => pick(setStatus)("FREE")} active={status === "FREE"} />
        <StatCard label="Join requests" dot="bg-alert" tone="alert" value={pending.isLoading ? null : pending.drivers.length} caption="Waiting for you" />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,330px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <InviteCodeCard joinCode={joinCode} company={profile.name} />
          <JoinRequests requests={pending.drivers} loading={pending.isLoading} onReject={setRejecting} />
        </div>

        <Panel className="min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 px-5 py-4">
            <h2 className="mr-auto text-lg font-semibold">All drivers</h2>
            <FilterPill caption="Status" value={status} options={STATUS_OPTIONS} onChange={pick(setStatus)} align="right" />
            <FilterPill caption="Vehicle" value={vehicle} options={VEHICLE_OPTIONS} onChange={pick(setVehicle)} align="right" />
          </div>
          {loading ? (
            <div className="space-y-2 px-5 pb-5">
              {[0, 1, 2, 3, 4].map((i) => (
                <SkeletonBlock key={i} className="h-12" />
              ))}
            </div>
          ) : roster.error && !roster.data ? (
            <ErrorState title="Unable to load drivers." message={roster.error.message} onRetry={roster.refetch} className="min-h-[300px]" />
          ) : shown.length === 0 ? (
            <EmptyState
              icon={Users}
              title={rows.length ? "No drivers match these filters" : "No drivers yet"}
              description={rows.length ? undefined : "Drivers you approve appear here."}
              className="min-h-[300px]"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-canvas/70">
                  <tr>
                    <Th>Driver</Th>
                    <Th>Vehicle</Th>
                    <Th>Status</Th>
                    <Th>Current order</Th>
                    <Th>Last activity</Th>
                    <Th className="w-12">
                      <span className="sr-only">Open</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((d) => (
                    <tr key={d.id} className="border-t border-line">
                      <td className="py-2.5 pl-5 pr-4">
                        <Link to={`/fleet/drivers/${d.id}`} className="flex items-center gap-2.5">
                          <PersonAvatar src={d.avatar} name={d.name} size={30} />
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold hover:underline">{d.name}</span>
                            <span className="block truncate text-[11px] text-gray">{d.phone || d.email || ""}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-[13px]">{d.vehicleType ? [vehicleLabel(d.vehicleType), d.vehicleNumber].filter(Boolean).join(" · ") : <span className="text-gray">Not set</span>}</td>
                      <td className="px-4 py-2.5">
                        <SoftPill tone={d.activity.tone}>{d.activity.label}</SoftPill>
                      </td>
                      <td className="px-4 py-2.5 text-[13px] font-semibold">
                        {d.activity.order ? (
                          <Link to={`/fleet/orders/${d.activity.order.id}`} className="hover:underline">
                            {d.activity.order.reference}
                          </Link>
                        ) : (
                          <span className="font-normal text-gray">–</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-[12px] text-gray">{timeAgo(d.lastAt, now) || "—"}</td>
                      <td className="py-2.5 pl-1 pr-4">
                        <EyeLink to={`/fleet/drivers/${d.id}`} label={`Open ${d.name}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!loading && filtered.length > PAGE_SIZE && (
            <Pager page={current} count={pages} onChange={setPage} summary={`Showing ${(current - 1) * PAGE_SIZE + 1}–${Math.min(current * PAGE_SIZE, filtered.length)} of ${filtered.length} drivers`} />
          )}
        </Panel>
      </div>
      <RejectDialog driver={rejecting} onClose={() => setRejecting(null)} />
    </div>
  );
};

export default FleetDrivers;
