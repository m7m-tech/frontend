import React from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Bell,
  ChartNoAxesColumn,
  CircleHelp,
  ClipboardList,
  House,
  LogOut,
  MessageCircle,
  RefreshCw,
  Settings,
  Truck,
  Users,
} from "lucide-react";
import RouteXLogo from "../layout/RouteXLogo";
import { Avatar, LogoTile } from "../ui/kit";
import { WA_STATE } from "../../services/whatsappService";

export const BUSINESS_NAV = [
  { to: "/dashboard", label: "Home", icon: House },
  { to: "/orders", label: "Orders", icon: ClipboardList },
  { to: "/insights", label: "Insights", icon: ChartNoAxesColumn },
  { to: "/delivery-partner", label: "Delivery partner", icon: Truck },
];

export const FLEET_NAV = [
  { to: "/fleet", label: "Home", icon: House, end: true },
  { to: "/fleet/orders", label: "Orders", icon: ClipboardList },
  { to: "/fleet/drivers", label: "Drivers", icon: Users },
];

const itemCls = (active, soft = false) =>
  `flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm transition ${
    active ? (soft ? "bg-brand-soft font-medium text-black" : "bg-brand font-semibold text-black") : "text-black hover:bg-canvas"
  }`;

/** WhatsApp connection, always visible for stores; a link to fix it when it isn't connected. */
const WhatsAppStatus = ({ status, onNavigate }) => {
  if (!status) return null;
  const { data, isLoading, refetch } = status;
  if (isLoading) return <div aria-hidden="true" className="skeleton mx-1 mb-2 h-12 rounded-xl" />;
  const state = data?.state;
  const connected = state === WA_STATE.CONNECTED;
  const connecting = state === WA_STATE.CONNECTING;

  if (!data) {
    return (
      <button type="button" onClick={refetch} className="mb-2 flex w-full items-center gap-2.5 rounded-xl border border-line px-3 py-2 text-left hover:bg-canvas">
        <MessageCircle size={17} strokeWidth={1.75} className="shrink-0 text-gray" aria-hidden="true" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[13px] font-medium">WhatsApp</span>
          <span className="block text-[11px] text-gray">Status unavailable · Retry</span>
        </span>
        <RefreshCw size={14} className="text-gray" aria-hidden="true" />
      </button>
    );
  }

  const label = connected ? "Connected" : connecting ? "Waiting for scan" : state === WA_STATE.NOT_CONFIGURED ? "Not connected" : state === WA_STATE.UNKNOWN ? data.raw || "Status unknown" : "Disconnected";
  const body = (
    <>
      <span className="relative shrink-0">
        <MessageCircle size={17} strokeWidth={1.75} aria-hidden="true" />
        <span className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-white ${connected ? "bg-brand" : connecting ? "bg-yellow" : "bg-alert"}`} />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-[13px] font-medium text-black">WhatsApp</span>
        <span className={`block truncate text-[11px] ${connected ? "text-brand-ink" : connecting ? "text-st-amber" : "text-alert"}`}>{label}</span>
      </span>
    </>
  );

  if (connected) {
    return (
      <div title={data.phone ? `Connected as ${data.phone}` : "WhatsApp connected"} className="mb-2 flex items-center gap-2.5 rounded-xl border border-line px-3 py-2">
        {body}
      </div>
    );
  }
  return (
    <Link to="/whatsapp-setup" onClick={onNavigate} className="mb-2 flex items-center gap-2.5 rounded-xl border border-alert/30 bg-alert-soft/50 px-3 py-2 hover:bg-alert-soft">
      {body}
      <span className="text-[11px] font-semibold text-alert">{connecting ? "Finish" : "Reconnect"}</span>
    </Link>
  );
};

const Sidebar = ({ nav, account, accountType, user, unread, notificationsOpen, onToggleNotifications, whatsapp, onNavigate, onLogout }) => (
  <div className="flex h-full flex-col bg-white px-4 pb-4 pt-6">
    <Link to={nav[0].to} onClick={onNavigate} className="mb-5 block w-fit px-1" aria-label="RouteX home">
      <RouteXLogo className="h-[19px] w-auto" />
    </Link>

    <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-line p-2">
      <LogoTile src={account.logo} name={account.name || user.name} size={34} />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-[13px] font-semibold text-black">{account.name || "Your account"}</p>
        <p className="text-[11px] text-gray">{accountType}</p>
      </div>
    </div>

    <nav aria-label="Main" className="flex flex-col gap-1">
      {nav.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate} className={({ isActive }) => itemCls(isActive && !notificationsOpen)}>
          <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
          {label}
        </NavLink>
      ))}
      <button
        type="button"
        data-notifications-trigger
        aria-expanded={notificationsOpen}
        onClick={onToggleNotifications}
        className={`${itemCls(notificationsOpen)} cursor-pointer`}
      >
        <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
        Notifications
        {unread > 0 && (
          <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-alert px-1.5 text-[11px] font-semibold text-white" aria-label={`${unread} unread`}>
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
    </nav>

    <div className="mt-auto flex flex-col gap-1 pt-6">
      <WhatsAppStatus status={whatsapp} onNavigate={onNavigate} />
      <NavLink to="/settings" onClick={onNavigate} className={({ isActive }) => itemCls(isActive && !notificationsOpen)}>
        <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
        Settings
      </NavLink>
      <NavLink to="/help" onClick={onNavigate} className={({ isActive }) => itemCls(isActive && !notificationsOpen, true)}>
        <CircleHelp size={18} strokeWidth={1.75} aria-hidden="true" />
        Help
      </NavLink>
      <div className="mt-2 flex items-center gap-2.5 border-t border-line px-1 pt-3">
        <Avatar src={user.avatar} name={user.name} size={34} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[13px] font-semibold text-black">{user.name}</p>
          <p className="text-[11px] text-gray">Owner</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          aria-label="Log out"
          title="Log out"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-gray transition hover:bg-alert-soft hover:text-alert"
        >
          <LogOut size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>
);

export default Sidebar;
