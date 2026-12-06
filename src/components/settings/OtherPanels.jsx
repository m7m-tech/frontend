import React, { useState } from "react";
import { Copy, Check, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useChangePassword } from "../../hooks/useProfile";
import { Button, Card, Checkbox, FormField, Note, Pill, Toggle, fieldClass } from "../ui/kit";
import { PASSWORD_RULES, passwordIsStrong } from "../auth/AuthKit";
import { displayName, initialsOf } from "../../services/companyService";
import { regenerateJoinCode, setJoinCodeEnabled } from "../../services/accountService";
import { NOTIFICATION_EVENTS, readNotificationPrefs, saveNotificationPrefs } from "../../utils/notificationPrefs";
import { pushPermission, getFcmToken } from "../../config/messaging";
import { useWhatsAppDisconnect } from "../../hooks/useWhatsApp";
import { WA_STATE } from "../../services/whatsappService";
import { ConfirmDialog } from "../ui/Modal";

// ---- Notifications ---------------------------------------------------------

// Delivery companies: no WhatsApp orders, and pickups are from businesses.
const FLEET_EVENT_TEXT = { picked_up: "A driver collects an order from a business" };
const eventsFor = (fleet) =>
  fleet ? NOTIFICATION_EVENTS.filter((ev) => ev.key !== "whatsapp_order").map((ev) => ({ ...ev, detail: FLEET_EVENT_TEXT[ev.key] || ev.detail })) : NOTIFICATION_EVENTS;

export const NotificationsPanel = ({ fleet = false }) => {
  const [prefs, setPrefs] = useState(readNotificationPrefs);
  const [saved, setSaved] = useState("");
  const [push, setPush] = useState(pushPermission);

  const toggle = (key) => (on) => {
    setPrefs((p) => ({ ...p, inApp: { ...p.inApp, [key]: on } }));
    setSaved("");
  };

  const enablePush = async () => {
    await getFcmToken({ prompt: true });
    setPush(pushPermission());
  };

  return (
    <Card className="p-6">
      <h2 className="text-[17px] font-semibold">Notifications</h2>
      <p className="text-xs text-gray">Choose what reaches you, and where. Urgent alerts always show inside RouteX.</p>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead>
            <tr className="bg-canvas/70 text-xs text-gray">
              <th className="rounded-l-xl px-4 py-2.5 font-normal">What happens</th>
              <th className="w-24 px-2 py-2.5 text-center font-normal">In RouteX</th>
              <th className="w-24 px-2 py-2.5 text-center font-normal">Email</th>
              <th className="w-24 rounded-r-xl px-2 py-2.5 text-center font-normal">WhatsApp</th>
            </tr>
          </thead>
          <tbody>
            {eventsFor(fleet).map((ev) => (
              <tr key={ev.key} className="border-b border-line">
                <td className="px-4 py-3">
                  <p className="text-black">{ev.title}</p>
                  <p className="text-xs text-gray">{ev.detail}</p>
                </td>
                <td className="px-2 text-center">
                  <span className="inline-flex">
                    <Checkbox checked={ev.locked || prefs.inApp[ev.key]} disabled={ev.locked} onChange={toggle(ev.key)} label={`${ev.title} in RouteX`} />
                  </span>
                </td>
                {["Email", "WhatsApp"].map((ch) => (
                  <td key={ch} className="px-2 text-center" title="Set by RouteX for now">
                    <span className="inline-flex">
                      <Checkbox checked={false} disabled onChange={() => {}} label={`${ev.title} by ${ch}`} />
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-gray">Email and WhatsApp alerts are managed by RouteX for now. Your In RouteX choices are saved on this device.</p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <div>
          <p className="text-sm font-semibold">Browser notifications</p>
          <p className="text-xs text-gray">
            {push === "granted"
              ? "On — RouteX can alert you even when this tab is in the background."
              : push === "denied"
                ? "Blocked in your browser settings. Allow notifications for this site to turn them on."
                : push === "unsupported"
                  ? "This browser doesn't support web notifications."
                  : "Get alerts on this computer even when RouteX isn't open."}
          </p>
        </div>
        {push === "default" && (
          <Button variant="outline" onClick={enablePush}>
            Turn on
          </Button>
        )}
        {push === "granted" && <Pill tone="green">On</Pill>}
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => {
            setPrefs(readNotificationPrefs());
            setSaved("");
          }}
        >
          Discard
        </Button>
        <Button
          onClick={() => {
            saveNotificationPrefs(prefs);
            setSaved("Saved.");
          }}
        >
          Save changes
        </Button>
      </div>
      {saved && <p role="status" className="mt-2 text-right text-xs text-brand-ink">{saved}</p>}
    </Card>
  );
};

// ---- Plan ----------------------------------------------------------------------

export const PlanPanel = () => {
  const { user } = useAuth();
  const plan = user?.plan || user?.subscription || null;
  return (
    <Card className="p-6">
      {plan ? (
        <div className="rounded-xl bg-brand-soft p-5">
          <p className="text-xs text-gray">Current plan</p>
          <p className="text-[26px] font-semibold">{plan.name || plan.title || String(plan)}</p>
          {plan.price != null && <p className="text-sm font-semibold">{plan.currency || "SAR"} {plan.price} <span className="font-normal text-gray">/ month</span></p>}
        </div>
      ) : (
        <div className="rounded-xl bg-canvas p-5">
          <p className="text-xs text-gray">Current plan</p>
          <p className="mt-1 text-[17px] font-semibold">Plan details aren't available in your account yet</p>
          <p className="mt-1 text-[13px] text-gray">Billing is handled by RouteX. To see, change or cancel your plan, contact support.</p>
        </div>
      )}
      <Button variant="outline" to="/help/contact?topic=Plan%20and%20billing" className="mt-5">
        Contact support
      </Button>
    </Card>
  );
};

// ---- Team ----------------------------------------------------------------------

export const TeamPanel = () => {
  const { user } = useAuth();
  const name = displayName(user);
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">Team members</h2>
          <p className="text-xs text-gray">People who can use this account.</p>
        </div>
        <Button disabled title="Inviting team members isn't available yet">
          + Invite member
        </Button>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[460px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-gray">
              <th className="py-2 font-normal">Member</th>
              <th className="w-28 py-2 font-normal">Role</th>
              <th className="w-28 py-2 font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="py-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink">{initialsOf(name)}</span>
                  <span>
                    <span className="block font-semibold">{name}</span>
                    <span className="block text-xs text-gray">{user?.email}</span>
                  </span>
                </div>
              </td>
              <td>
                <Pill tone="green" dot={false}>Owner</Pill>
              </td>
              <td>
                <Pill tone="green" dot={false}>Active</Pill>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <Note className="mt-4 text-xs">Owners manage account details and the plan. Inviting staff members isn't available yet.</Note>
    </Card>
  );
};

// ---- Password and security --------------------------------------------------------

const deviceName = () => {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows PC" : "This device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${os} · ${browser}`;
};

export const SecurityPanel = ({ onLogout }) => {
  const { mutate, pending, error, resetError } = useChangePassword();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
    setSaved(false);
    resetError();
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.current) found.current = "Enter your current password.";
    if (!passwordIsStrong(form.next)) found.next = `Use ${PASSWORD_RULES.map((r) => r.label.toLowerCase()).join(", ")}.`;
    if (form.confirm !== form.next) found.confirm = "The passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const res = await mutate({ currentPassword: form.current, newPassword: form.next, confirmNewPassword: form.confirm });
    if (res.ok) {
      setForm({ current: "", next: "", confirm: "" });
      setSaved(true);
    }
  };

  return (
    <Card className="p-6">
      <form onSubmit={submit} noValidate>
        <h2 className="text-[17px] font-semibold">Password</h2>
        <FormField label="Current password" error={errors.current} className="mt-3 md:w-1/2 md:pr-2">
          <input type="password" autoComplete="current-password" className={fieldClass} value={form.current} onChange={set("current")} />
        </FormField>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <FormField label="New password" error={errors.next}>
            <input type="password" autoComplete="new-password" className={fieldClass} value={form.next} onChange={set("next")} placeholder="Enter a new password" />
          </FormField>
          <FormField label="Confirm new password" error={errors.confirm}>
            <input type="password" autoComplete="new-password" className={fieldClass} value={form.confirm} onChange={set("confirm")} placeholder="Repeat the new password" />
          </FormField>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-alert">{error}</p>}
        {saved && <p role="status" className="mt-3 text-sm text-brand-ink">Password updated.</p>}
        <Button type="submit" className="mt-4" disabled={pending}>
          {pending ? "Updating…" : "Update password"}
        </Button>
      </form>

      <hr className="my-6 border-line" />
      <h2 className="text-[17px] font-semibold">Where you're signed in</h2>
      <div className="mt-3 flex items-center justify-between gap-3 border-b border-line py-3">
        <div>
          <p className="text-sm">{deviceName()}</p>
          <p className="text-xs text-gray">This device · active now</p>
        </div>
        <button type="button" onClick={onLogout} className="text-[13px] font-semibold text-alert hover:underline">
          Sign out
        </button>
      </div>
      <p className="mt-2 text-xs text-gray">Other devices sign out on their own when their session ends.</p>
    </Card>
  );
};

// ---- WhatsApp ----------------------------------------------------------------------

const WA_LABEL = {
  [WA_STATE.CONNECTED]: ["green", "Connected"],
  [WA_STATE.CONNECTING]: ["amber", "Waiting for scan"],
  [WA_STATE.DISCONNECTED]: ["red", "Disconnected"],
  [WA_STATE.NOT_CONFIGURED]: ["red", "Not connected"],
  [WA_STATE.UNKNOWN]: ["gray", "Status unknown"],
};

export const WhatsAppPanel = ({ scope, whatsapp }) => {
  const [confirming, setConfirming] = useState(false);
  const { disconnect, pending, error } = useWhatsAppDisconnect(scope);
  const state = whatsapp.data?.state;
  const [tone, label] = WA_LABEL[state] || WA_LABEL[WA_STATE.UNKNOWN];
  const connected = state === WA_STATE.CONNECTED;

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">WhatsApp</h2>
          <p className="text-xs text-gray">RouteX turns messages on your business WhatsApp into orders.</p>
        </div>
        {whatsapp.data && <Pill tone={tone}>{label}</Pill>}
      </div>
      {whatsapp.isLoading ? (
        <div className="skeleton mt-5 h-11 w-48 rounded-full" aria-hidden="true" />
      ) : !whatsapp.data ? (
        <div className="mt-5 flex items-center gap-3 text-sm text-gray">
          We couldn't read the WhatsApp status.
          <Button variant="outline" size="sm" onClick={whatsapp.refetch}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap gap-2">
          {whatsapp.data.phone && <p className="mr-auto self-center text-sm">Linked number: <span dir="ltr" className="font-semibold">{whatsapp.data.phone}</span></p>}
          {!connected && <Button to="/whatsapp-setup">{state === WA_STATE.CONNECTING ? "Finish setup" : "Connect WhatsApp"}</Button>}
          {connected && (
            <Button variant="danger-outline" onClick={() => setConfirming(true)}>
              Disconnect
            </Button>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={async () => {
          if (await disconnect()) setConfirming(false);
        }}
        title="Disconnect WhatsApp?"
        cancelLabel="Keep connected"
        confirmLabel="Disconnect"
        pending={pending}
        error={error}
      >
        New orders from WhatsApp chats will stop reaching RouteX until you scan the QR code again.
      </ConfirmDialog>
    </Card>
  );
};

// ---- Fleet join code ----------------------------------------------------------------

export const JoinCodePanel = ({ profile }) => {
  const [code, setCode] = useState(profile.joinCode);
  const [enabled, setEnabled] = useState(profile.joinCodeEnabled ?? true);
  const [state, setState] = useState({ busy: false, error: "", copied: false });

  const run = async (fn) => {
    setState({ busy: true, error: "", copied: false });
    try {
      await fn();
      setState({ busy: false, error: "", copied: false });
    } catch (err) {
      setState({ busy: false, error: err.message, copied: false });
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setState((s) => ({ ...s, copied: true }));
      setTimeout(() => setState((s) => ({ ...s, copied: false })), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-[17px] font-semibold">Driver join code</h2>
      <p className="text-xs text-gray">Drivers enter this code in the RouteX app to ask to join your company. You approve each request.</p>

      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-canvas p-4">
        <span className={`mr-auto font-mono text-[26px] font-semibold tracking-[0.2em] ${enabled ? "text-black" : "text-gray line-through"}`}>{code || "— — — —"}</span>
        <Button variant="outline" size="sm" onClick={copy} disabled={!code || !enabled}>
          {state.copied ? <Check size={14} /> : <Copy size={14} />} {state.copied ? "Copied" : "Copy"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={state.busy}
          onClick={() =>
            run(async () => {
              const next = await regenerateJoinCode();
              if (next) setCode(next);
            })
          }
        >
          <RefreshCw size={14} /> {code ? "New code" : "Create code"}
        </Button>
      </div>
      {!code && <p className="mt-2 text-xs text-gray">Your code isn't in your account details yet — create one to share it.</p>}

      <div className="mt-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Accept new join requests</p>
          <p className="text-xs text-gray">Turn off to stop drivers joining with this code.</p>
        </div>
        <Toggle
          checked={enabled}
          label="Accept new join requests"
          disabled={state.busy}
          onChange={(on) =>
            run(async () => {
              await setJoinCodeEnabled(on);
              setEnabled(on);
            })
          }
        />
      </div>
      {state.error && <p role="alert" className="mt-3 text-sm text-alert">{state.error}</p>}
    </Card>
  );
};
