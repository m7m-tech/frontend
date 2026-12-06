import React from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { PageHeader, SubNav } from "../components/ui/kit";
import ProfilePanel from "../components/settings/ProfilePanel";
import LocationPanel from "../components/settings/LocationPanel";
import { NotificationsPanel, PlanPanel, SecurityPanel, TeamPanel, WhatsAppPanel } from "../components/settings/OtherPanels";
import FleetSettings from "../components/fleet/FleetSettings";

const BUSINESS_TABS = [
  { key: "profile", label: "Business profile", subtitle: "Your business details, pickup address and plan" },
  { key: "pickup", label: "Pickup address", subtitle: "Where drivers collect your orders." },
  { key: "notifications", label: "Notifications", subtitle: "What reaches you, and how." },
  { key: "whatsapp", label: "WhatsApp", subtitle: "The WhatsApp number your orders come from." },
  { key: "plan", label: "Plan", subtitle: "Your RouteX subscription and billing." },
  { key: "team", label: "Team", subtitle: "People who can use this business account." },
  { key: "security", label: "Password and security", subtitle: "Your password, sign-in and devices." },
];

const Settings = () => {
  const { profile, fleet, companyId, whatsapp, joinCode, requestLogout } = useOutletContext();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tabs = BUSINESS_TABS;
  const tab = tabs.find((t) => t.key === params.get("tab")) || tabs[0];
  if (fleet) return <FleetSettings profile={profile} joinCode={joinCode} onLogout={requestLogout} />;

  const signOut = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle={tab.subtitle} className="mt-8" />
      <div className="grid items-start gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <div className="no-scrollbar overflow-x-auto rounded-2xl border border-line bg-white p-2 lg:overflow-visible">
          <SubNav items={tabs} value={tab.key} onChange={(key) => setParams(key === "profile" ? {} : { tab: key }, { replace: true })} />
        </div>
        <div className="min-w-0">
          {tab.key === "profile" && <ProfilePanel profile={profile} fleet={fleet} />}
          {tab.key === "pickup" && <LocationPanel profile={profile} fleet={fleet} />}
          {tab.key === "notifications" && <NotificationsPanel />}
          {tab.key === "whatsapp" && <WhatsAppPanel scope={companyId || user?.id || user?.email} whatsapp={whatsapp} />}
          {tab.key === "plan" && <PlanPanel />}
          {tab.key === "team" && <TeamPanel />}
          {tab.key === "security" && <SecurityPanel onLogout={signOut} />}
        </div>
      </div>
    </div>
  );
};

export default Settings;
