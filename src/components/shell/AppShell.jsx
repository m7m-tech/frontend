import React, { useCallback, useEffect, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, Menu, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { setUnauthorizedHandler } from "../../api/axios";
import useCompany from "../../hooks/useCompany";
import useNotifications from "../../hooks/useNotifications";
import { useWhatsAppStatus } from "../../hooks/useWhatsApp";
import { WA_STATE } from "../../services/whatsappService";
import { NON_APPROVED_STATUSES, displayName, userAvatar } from "../../services/companyService";
import { isDriver, isFleetOwner, isSuperAdmin } from "../../utils/roles";
import RouteXLogo from "../layout/RouteXLogo";
import Sidebar, { BUSINESS_NAV, FLEET_NAV } from "./Sidebar";
import NotificationsPanel from "./NotificationsPanel";
import WhatsAppBanner from "../whatsapp/WhatsAppBanner";
import { ConfirmDialog } from "../ui/Modal";
import FleetHeader from "../fleet/FleetHeader";
import { useJoinCode } from "../../hooks/useFleet";
import { useOrders } from "../../hooks/useOrders";
import { useBusinessLiveSync } from "../../hooks/useLiveTracking";

const SHARED_PATHS = ["/settings", "/help"];

const AppShell = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { companyId, profile } = useCompany();
  const fleet = isFleetOwner(user);
  const scope = companyId || user?.id || user?.email;
  // WhatsApp is a store feature; fleet owners never query it.
  const whatsapp = useWhatsAppStatus(!fleet && isAuthenticated ? scope : null);
  const waState = whatsapp.data?.state;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const notifications = useNotifications({ whatsappState: fleet ? null : waState, enabled: isAuthenticated, fleet });
  const joinCode = useJoinCode();
  // Same cached list the notifications use (no extra request). While a store
  // order is with a driver, the live socket pushes status changes instantly.
  const { orders } = useOrders();
  const approved = !NON_APPROVED_STATUSES.has(user?.status);
  useBusinessLiveSync(!fleet && isAuthenticated && approved && orders.some((o) => o.status === "ASSIGNED" || o.status === "IN_TRANSIT"));

  const handleLogout = useCallback(() => {
    logout();
    navigate("/login", { replace: true });
  }, [logout, navigate]);

  // A session that can't be renewed ends through AuthContext's logout.
  useEffect(() => {
    setUnauthorizedHandler(handleLogout);
    return () => setUnauthorizedHandler(null);
  }, [handleLogout]);

  // Close overlays on navigation.
  useEffect(() => {
    setDrawerOpen(false);
    setNotificationsOpen(false);
  }, [pathname]);

  if (!isAuthenticated || !localStorage.getItem("token")) return <Navigate to="/login" replace />;
  if (isDriver(user) || isSuperAdmin(user)) return <Navigate to="/unsupported-account" replace />;
  if (NON_APPROVED_STATUSES.has(user?.status)) return <Navigate to="/account-under-review" replace />;

  // Each account type stays inside its own area.
  const shared = SHARED_PATHS.some((p) => pathname.startsWith(p));
  if (!shared && fleet && !pathname.startsWith("/fleet")) return <Navigate to="/fleet" replace />;
  if (!shared && !fleet && pathname.startsWith("/fleet")) return <Navigate to="/dashboard" replace />;

  // First-time WhatsApp setup comes before the store dashboard. A dropped
  // connection stays in the app with the banner + sidebar prompt instead.
  if (!fleet && waState === WA_STATE.NOT_CONFIGURED && !shared) return <Navigate to="/whatsapp-setup" replace />;

  const nav = fleet ? FLEET_NAV : BUSINESS_NAV;
  const name = displayName(user);

  const notificationsPanel = (
    <NotificationsPanel
      open={notificationsOpen}
      onClose={() => setNotificationsOpen(false)}
      items={notifications.items}
      unread={notifications.unread}
      onMarkRead={notifications.markRead}
      onMarkAllRead={notifications.markAllRead}
      placement={fleet ? "dropdown" : "side"}
    />
  );
  const logoutDialog = (
    <ConfirmDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} onConfirm={handleLogout} title="Log out of RouteX?" cancelLabel="Stay" confirmLabel="Log out">
      <p>You'll need your email and password, or Google, to sign back in.</p>
    </ConfirmDialog>
  );
  const outletContext = { companyId, profile, whatsapp, fleet, joinCode, openNotifications: () => setNotificationsOpen(true), requestLogout: () => setLogoutOpen(true) };

  // Delivery companies: top navigation bar, full-width pages (design).
  if (fleet) {
    return (
      <div className="min-h-dvh bg-canvas font-base text-black">
        <FleetHeader
          code={joinCode.code}
          codeEnabled={joinCode.enabled}
          user={{ name, avatar: userAvatar(user) }}
          account={profile}
          unread={notifications.unread}
          notificationsOpen={notificationsOpen}
          onToggleNotifications={() => setNotificationsOpen((v) => !v)}
          onLogout={() => setLogoutOpen(true)}
        />
        {notificationsPanel}
        {logoutDialog}
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-10 pt-5 sm:px-6 lg:px-8">
          <Outlet context={outletContext} />
        </main>
      </div>
    );
  }
  const sidebar = (
    <Sidebar
      nav={nav}
      account={profile}
      accountType={fleet ? "Delivery company" : "Business account"}
      user={{ name, avatar: userAvatar(user) }}
      unread={notifications.unread}
      notificationsOpen={notificationsOpen}
      onToggleNotifications={() => {
        setDrawerOpen(false);
        setNotificationsOpen((v) => !v);
      }}
      whatsapp={fleet ? null : whatsapp}
      onNavigate={() => setDrawerOpen(false)}
      onLogout={() => {
        setDrawerOpen(false);
        setLogoutOpen(true);
      }}
    />
  );

  return (
    <div className="min-h-dvh bg-canvas font-base text-black">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-[960] hidden w-[248px] border-r border-line lg:block">{sidebar}</aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-[1100] flex h-16 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu" className="grid h-10 w-10 place-items-center rounded-full hover:bg-canvas">
          <Menu size={20} />
        </button>
        <RouteXLogo className="h-[17px] w-auto" />
        <button
          type="button"
          data-notifications-trigger
          onClick={() => setNotificationsOpen((v) => !v)}
          aria-label={`Notifications${notifications.unread ? `, ${notifications.unread} unread` : ""}`}
          className="relative ml-auto grid h-10 w-10 place-items-center rounded-full hover:bg-canvas"
        >
          <Bell size={20} />
          {notifications.unread > 0 && (
            <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-alert px-1 text-[10px] font-semibold text-white">
              {notifications.unread > 9 ? "9+" : notifications.unread}
            </span>
          )}
        </button>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[1200] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/30" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] animate-[panel-in_.2s_ease-out] shadow-2xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-5 z-10 grid h-9 w-9 place-items-center rounded-full bg-white text-gray hover:bg-canvas"
            >
              <X size={18} />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      {notificationsPanel}

      {logoutDialog}

      <main className="lg:pl-[248px]">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {!fleet && !SHARED_PATHS.includes(pathname) && <WhatsAppBanner state={waState} />}
          <Outlet context={outletContext} />
        </div>
      </main>
    </div>
  );
};

export default AppShell;
