import React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Bell, ChevronRight, LogOut, MapPin, QrCode, Shield, User } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ProfilePanel from "../settings/ProfilePanel";
import LocationPanel from "../settings/LocationPanel";
import { NotificationsPanel, SecurityPanel } from "../settings/OtherPanels";
import { Card, Toggle } from "../ui/kit";
import InviteCodeCard from "./InviteCodeCard";

// Panels with an endpoint behind them. The design's "Tracking preferences"
// and "Operations preferences" (alert thresholds, auto-accept, …) have no
// API yet, so they aren't offered.
const TABS = [
  { key: "profile", label: "My profile", sub: "Name, photo and contact details", icon: User },
  { key: "security", label: "Password and security", sub: "Change your password", icon: Shield },
  { key: "notifications", label: "Notifications", sub: "What reaches you and how", icon: Bell },
  { key: "location", label: "Company location", sub: "Where your company is based", icon: MapPin },
  { key: "fleet", label: "Fleet and joining", sub: "Invite code and who can join", icon: QrCode },
];

/** PATCH /companies/me/code { enabled } + the invite code card. */
const FleetJoiningPanel = ({ joinCode, company }) => (
  <Card className="p-6">
    <h2 className="text-[17px] font-semibold">Fleet and joining</h2>
    <p className="text-xs text-gray">Decide how drivers join {company || "your company"}.</p>

    <div className={`mt-5 flex flex-wrap items-center gap-4 rounded-2xl border px-4 py-4 ${joinCode.enabled ? "border-brand bg-brand-soft" : "border-line bg-canvas"}`}>
      <span className={`grid h-9 w-9 place-items-center rounded-full ${joinCode.enabled ? "bg-white text-brand-ink" : "bg-white text-gray"}`}>
        <QrCode size={17} aria-hidden="true" />
      </span>
      <div className="mr-auto min-w-0">
        <p className="text-sm font-semibold">{joinCode.enabled ? "Invite code is on" : "Invite code is off"}</p>
        <p className="text-xs text-gray">
          {joinCode.enabled ? "Drivers who enter your code in the RouteX driver app ask to join. You approve each request on the Drivers page." : "Nobody can use your code to join until you turn it back on."}
        </p>
      </div>
      <Toggle checked={joinCode.enabled} disabled={joinCode.busy} onChange={(on) => joinCode.setEnabled(on)} label="Invite code on" />
    </div>
    {joinCode.error && <p role="alert" className="mt-2 text-sm text-alert">{joinCode.error}</p>}

    <InviteCodeCard joinCode={joinCode} company={company} className="mt-5 max-w-md" />
  </Card>
);

const FleetSettings = ({ profile, joinCode, onLogout }) => {
  const [params, setParams] = useSearchParams();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const tab = TABS.find((t) => t.key === params.get("tab")) || TABS[0];

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-[clamp(1.6rem,2.4vw,2rem)] font-semibold leading-tight tracking-[-0.02em]">Settings</h1>
        <p className="text-[13px] text-gray">Your account and how RouteX works for you</p>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,308px)_minmax(0,1fr)]">
        <nav aria-label="Settings" className="flex flex-col rounded-[20px] border border-line bg-white p-3 lg:min-h-[560px]">
          <ul className="no-scrollbar flex gap-1.5 overflow-x-auto lg:flex-col lg:overflow-visible">
            {TABS.map((t) => {
              const on = t.key === tab.key;
              return (
                <li key={t.key} className="shrink-0">
                  <button
                    type="button"
                    aria-current={on ? "page" : undefined}
                    onClick={() => setParams(t.key === "profile" ? {} : { tab: t.key }, { replace: true })}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${on ? "border-brand bg-brand-soft" : "border-transparent hover:bg-canvas"}`}
                  >
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${on ? "border-brand bg-brand text-black" : "border-line bg-canvas text-black/70"}`}>
                      <t.icon size={17} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block whitespace-nowrap text-[13px] ${on ? "font-semibold" : "font-medium"}`}>{t.label}</span>
                      <span className="hidden truncate text-[11px] text-gray lg:block">{t.sub}</span>
                    </span>
                    <ChevronRight size={16} className="hidden text-black/50 lg:block" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={onLogout} className="mt-3 hidden items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] font-semibold text-alert hover:bg-alert-soft/60 lg:mt-auto lg:flex">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-alert-soft">
              <LogOut size={17} strokeWidth={1.75} aria-hidden="true" />
            </span>
            Log out
          </button>
        </nav>
        <div className="min-w-0">
          {tab.key === "profile" && <ProfilePanel profile={profile} fleet />}
          {tab.key === "security" && (
            <SecurityPanel
              onLogout={() => {
                logout();
                navigate("/login", { replace: true });
              }}
            />
          )}
          {tab.key === "notifications" && <NotificationsPanel fleet />}
          {tab.key === "location" && <LocationPanel profile={profile} fleet />}
          {tab.key === "fleet" && <FleetJoiningPanel joinCode={joinCode} company={profile.name} />}
        </div>
      </div>
    </div>
  );
};

export default FleetSettings;
