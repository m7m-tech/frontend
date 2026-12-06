import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Bell, Check, ChevronDown, CircleHelp, Copy, LogOut, Menu, QrCode, Search, Settings, X } from "lucide-react";
import RouteXLogo from "../layout/RouteXLogo";
import { LogoTile } from "../ui/kit";
import { copyText } from "./FleetKit";
import { QrDialog } from "./InviteCodeCard";

// Pages with a backend behind them. "Live tracking" runs on the
// /fleet-tracking socket; the design's "Operations" page needs alerts,
// which the API doesn't offer yet, so it isn't in the menu.
export const FLEET_LINKS = [
  { to: "/fleet", label: "Dashboard", end: true },
  { to: "/fleet/orders", label: "Orders" },
  { to: "/fleet/live", label: "Live tracking" },
  { to: "/fleet/businesses", label: "Businesses" },
  { to: "/fleet/drivers", label: "Drivers" },
  { to: "/settings", label: "Settings" },
];

const linkCls = ({ isActive }) =>
  `whitespace-nowrap rounded-full px-3.5 py-2 text-sm transition ${isActive ? "bg-brand font-semibold text-black" : "text-black hover:bg-white/70"}`;

const useOutside = (open, setOpen) => {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open, setOpen]);
  return ref;
};

/** "Fleet invite code 4TX-4Q7 [copy]" chip. */
export const InviteChip = ({ code, enabled = true, company, className = "" }) => {
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  if (!code) return null;
  return (
    <div className={`flex h-12 items-center gap-2.5 rounded-full border border-line bg-white pl-1.5 pr-1.5 ${className}`}>
      <button
        type="button"
        onClick={() => setQrOpen(true)}
        disabled={!enabled}
        aria-label="Show invite QR code"
        title="Show QR code"
        className="grid h-9 w-9 place-items-center rounded-full text-black/70 transition hover:bg-brand-soft hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
      >
        <QrCode size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <QrDialog open={qrOpen} onClose={() => setQrOpen(false)} code={code} company={company} />
      <span className="leading-tight">
        <span className="block text-[11px] text-gray">Fleet invite code{enabled ? "" : " · off"}</span>
        <span className={`block font-mono text-[13px] font-semibold tracking-wide ${enabled ? "text-black" : "text-gray line-through"}`}>{code}</span>
      </span>
      <button
        type="button"
        onClick={async () => {
          if (await copyText(code)) {
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }
        }}
        aria-label={copied ? "Copied" : "Copy invite code"}
        title={copied ? "Copied" : "Copy code"}
        className="grid h-9 w-9 place-items-center rounded-full bg-brand text-black transition hover:bg-secondary"
      >
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      </button>
    </div>
  );
};

const RoundButton = ({ children, ...rest }) => (
  <button type="button" className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-white text-black transition hover:bg-canvas" {...rest}>
    {children}
  </button>
);

const AccountMenu = ({ name, company, logo, onLogout }) => {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, setOpen);
  const item = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] hover:bg-canvas";
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-12 items-center gap-2.5 rounded-full border border-line bg-white py-1 pl-1 pr-3 transition hover:bg-canvas"
      >
        <LogoTile src={logo} name={company || name} size={38} className="rounded-full" />
        <span className="hidden min-w-0 text-left leading-tight sm:block">
          <span className="block max-w-[150px] truncate text-[13px] font-semibold text-black">{name}</span>
          <span className="block max-w-[150px] truncate text-[11px] text-gray">{company || "Delivery company"}</span>
        </span>
        <ChevronDown size={16} className={`text-black/70 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+8px)] z-[1150] w-56 rounded-2xl border border-line bg-white p-1.5 shadow-xl">
          <Link role="menuitem" to="/settings" onClick={() => setOpen(false)} className={item}>
            <Settings size={16} strokeWidth={1.75} aria-hidden="true" /> Settings
          </Link>
          <Link role="menuitem" to="/help" onClick={() => setOpen(false)} className={item}>
            <CircleHelp size={16} strokeWidth={1.75} aria-hidden="true" /> Help
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className={`${item} text-alert hover:bg-alert-soft`}
          >
            <LogOut size={16} strokeWidth={1.75} aria-hidden="true" /> Log out
          </button>
        </div>
      )}
    </div>
  );
};

const FleetHeader = ({ code, codeEnabled, user, account, unread, notificationsOpen, onToggleNotifications, onLogout }) => {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-[1000] border-b border-line/70 bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] w-full max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white lg:hidden">
          <Menu size={20} />
        </button>
        <Link to="/fleet" aria-label="RouteX dashboard" className="mr-3 shrink-0">
          <RouteXLogo className="h-[18px] w-auto" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {FLEET_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <InviteChip code={code} enabled={codeEnabled} company={account.name} className="hidden xl:flex" />
          <RoundButton aria-label="Search orders" title="Search orders" onClick={() => navigate("/fleet/orders?focus=search")}>
            <Search size={18} strokeWidth={1.75} />
          </RoundButton>
          <RoundButton
            data-notifications-trigger
            aria-expanded={notificationsOpen}
            aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
            onClick={onToggleNotifications}
          >
            <Bell size={18} strokeWidth={1.75} />
            {unread > 0 && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-alert ring-2 ring-white" aria-hidden="true" />}
          </RoundButton>
          <AccountMenu name={user.name} company={account.name} logo={account.logo || user.avatar} onLogout={onLogout} />
        </div>
      </div>

      {/* Portal: the header's backdrop-blur would otherwise trap this
          fixed drawer inside the 72px header box. */}
      {menuOpen &&
        createPortal(
        <div className="fixed inset-0 z-[1200] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMenuOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 flex w-[290px] max-w-[85vw] animate-[panel-in_.2s_ease-out] flex-col bg-white p-4 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <RouteXLogo className="h-[18px] w-auto" />
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="grid h-9 w-9 place-items-center rounded-full text-gray hover:bg-canvas">
                <X size={18} />
              </button>
            </div>
            <nav aria-label="Main" className="flex flex-col gap-1">
              {FLEET_LINKS.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setMenuOpen(false)} className={({ isActive }) => `rounded-xl px-3.5 py-3 text-sm ${isActive ? "bg-brand font-semibold" : "hover:bg-canvas"}`}>
                  {l.label}
                </NavLink>
              ))}
              <NavLink to="/help" onClick={() => setMenuOpen(false)} className={({ isActive }) => `rounded-xl px-3.5 py-3 text-sm ${isActive ? "bg-brand font-semibold" : "hover:bg-canvas"}`}>
                Help
              </NavLink>
            </nav>
            <InviteChip code={code} enabled={codeEnabled} company={account.name} className="mt-auto" />
          </div>
        </div>,
          document.body
        )}
    </header>
  );
};

export default FleetHeader;
