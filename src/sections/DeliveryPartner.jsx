import React, { useEffect, useMemo, useState } from "react";
import { Info, Truck } from "lucide-react";
import { useOrders } from "../hooks/useOrders";
import { Button, Card, LogoTile, Note, PageHeader, Pill } from "../components/ui/kit";
import { SkeletonBlock } from "../components/skeletons/primitives";
import { BEST_DRIVER_MAX, findBestDrivers } from "../services/accountService";
import { isFailed } from "../utils/orderStatus";
import { deliveredAt } from "../utils/insights";
import { formatDate } from "../utils/format";

// The API has no "link a delivery company" endpoint. This page therefore
// shows the company actually named on your orders, and the companies whose
// drivers are near your shop (POST /routing/best-driver) — nothing invented.

const NO_LINK_NOTE =
  "Linking a delivery company to your account isn't available in RouteX yet. Until it is, assign each order to one of the closest drivers from the order page.";

const usePartner = (orders) =>
  useMemo(() => {
    const counts = new Map();
    for (const o of orders) if (o.partnerName) counts.set(o.partnerName, (counts.get(o.partnerName) || 0) + 1);
    const name = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!name) return null;
    const mine = orders.filter((o) => o.partnerName === name);
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const thisMonth = mine.filter((o) => new Date(o.createdAt) >= monthStart);
    const durations = mine
      .map((o) => (o.pickedUpAt && deliveredAt(o) ? (new Date(deliveredAt(o)) - new Date(o.pickedUpAt)) / 60000 : null))
      .filter((m) => m !== null && m >= 0);
    return {
      name,
      phone: mine.find((o) => o.partnerPhone)?.partnerPhone || null,
      since: mine.reduce((min, o) => (!min || new Date(o.createdAt) < new Date(min) ? o.createdAt : min), null),
      ordersThisMonth: thisMonth.length,
      avgMinutes: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
      failedThisMonth: thisMonth.filter(isFailed).length,
    };
  }, [orders]);

const useNearbyCompanies = (enabled) => {
  const [state, setState] = useState({ loading: false, error: null, companies: [] });
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    setState({ loading: true, error: null, companies: [] });
    findBestDrivers({ limit: BEST_DRIVER_MAX })
      .then((candidates) => {
        const map = new Map();
        for (const c of candidates) {
          const key = c.companyName || "Independent drivers";
          map.set(key, (map.get(key) || 0) + 1);
        }
        if (alive) setState({ loading: false, error: null, companies: [...map.entries()].map(([name, drivers]) => ({ name, drivers })) });
      })
      .catch((error) => {
        if (alive) setState({ loading: false, error, companies: [] });
      });
    return () => {
      alive = false;
    };
  }, [enabled]);
  return state;
};

const Stat = ({ value, label }) => (
  <div className="rounded-xl bg-canvas p-4">
    <p className="text-[24px] font-semibold leading-tight">{value ?? "—"}</p>
    <p className="mt-1 text-xs text-gray">{label}</p>
  </div>
);

const CompanyList = ({ state }) => {
  if (state.loading)
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <SkeletonBlock key={i} className="h-14" />
        ))}
      </div>
    );
  if (state.error) {
    const noLocation = /location/i.test(state.error.message || "");
    return (
      <div className="rounded-xl bg-canvas p-4 text-[13px]">
        <p className="font-medium">{noLocation ? "Set your pickup address first" : "Couldn't load nearby companies"}</p>
        <p className="mt-1 text-gray">{noLocation ? "Companies are matched to where your shop is." : state.error.message}</p>
        {noLocation && (
          <Button size="sm" to="/settings?tab=pickup" className="mt-3">
            Set pickup address
          </Button>
        )}
      </div>
    );
  }
  if (!state.companies.length) return <p className="rounded-xl bg-canvas p-4 text-center text-[13px] text-gray">No delivery companies have drivers near your shop right now.</p>;
  return (
    <ul className="divide-y divide-line">
      {state.companies.map((c) => (
        <li key={c.name} className="flex items-center gap-3 py-3">
          <LogoTile name={c.name} size={36} className="rounded-full" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{c.name}</span>
          <Pill tone="green">{c.drivers} {c.drivers === 1 ? "driver" : "drivers"} nearby</Pill>
        </li>
      ))}
    </ul>
  );
};

const DeliveryPartner = () => {
  const { orders, isLoading } = useOrders();
  const partner = usePartner(orders);
  const [choosing, setChoosing] = useState(false);
  const nearby = useNearbyCompanies(!isLoading && (Boolean(partner) || choosing));

  if (isLoading) return <SkeletonBlock className="mt-14 h-[420px] rounded-2xl" />;

  if (!partner && choosing) {
    return (
      <Card className="mx-auto mt-6 max-w-[480px] p-8 text-center">
        <Pill tone="green" className="mx-auto">
          Step 2 of 2
        </Pill>
        <h1 className="mt-4 text-[24px] font-semibold">Choose who delivers your orders</h1>
        <p className="mt-2 text-[13px] text-gray">These delivery companies have drivers close to your shop right now.</p>
        <div className="mt-5 rounded-2xl border border-line px-4 text-left">
          <CompanyList state={nearby} />
        </div>
        <Note icon={Info} className="mt-4 text-left">
          {NO_LINK_NOTE}
        </Note>
        <button type="button" onClick={() => setChoosing(false)} className="mt-5 text-sm font-semibold hover:underline">
          I'll do this later
        </button>
      </Card>
    );
  }

  if (!partner) {
    return (
      <div>
        <PageHeader title="Delivery partner" subtitle="No delivery company yet" className="mt-8" />
        <Card className="flex min-h-[60vh] flex-col items-center justify-center px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-soft">
            <Truck size={22} strokeWidth={1.6} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-[20px] font-semibold">Choose a delivery company to start</h2>
          <p className="mt-2 max-w-md text-[13px] text-gray">
            Your orders, including the ones from WhatsApp, wait here until a driver accepts them. Most companies reply within a day.
          </p>
          <Button className="mt-5" onClick={() => setChoosing(true)}>
            Choose a delivery company
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Delivery partner" subtitle="The company that picks up and delivers your orders" className="mt-8" />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-6">
          <div className="flex flex-wrap items-center gap-4">
            <LogoTile name={partner.name} size={48} />
            <div className="mr-auto min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-[22px] font-semibold">{partner.name}</h2>
                <Pill tone="green">Linked</Pill>
              </div>
              {partner.since && <p className="text-xs text-gray">Working together since {formatDate(partner.since)}</p>}
            </div>
            {partner.phone && (
              <a href={`tel:${partner.phone}`} className="inline-flex h-11 items-center rounded-full border border-line px-5 text-sm font-medium hover:bg-canvas">
                Call <span dir="ltr" className="ml-1">{partner.phone}</span>
              </a>
            )}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat value={partner.ordersThisMonth} label="orders this month" />
            <Stat value={null} label="delivered on the first try" />
            <Stat value={partner.avgMinutes !== null ? `${partner.avgMinutes} min` : null} label="average from pickup to door" />
            <Stat value={partner.failedThisMonth} label="couldn't deliver this month" />
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-[15px] font-semibold">Other delivery companies near you</h2>
          <p className="mb-2 mt-1 text-xs text-gray">Companies with drivers close to your shop right now.</p>
          <CompanyList state={nearby} />
          <Note icon={Info} className="mt-3 text-xs">
            {NO_LINK_NOTE}
          </Note>
        </Card>
      </div>
    </div>
  );
};

export default DeliveryPartner;
