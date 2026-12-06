import React, { useCallback, useEffect, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Button, Card, FormField, fieldClass } from "../ui/kit";
import PinMap, { DEFAULT_CENTER, PIN_ZOOM } from "../orders/PinMap";
import { updateCompanyLocation, updateStoreLocation } from "../../services/accountService";
import { readOnboarding } from "../../utils/onboarding";

/**
 * Store pickup point (PATCH /businesses/me/location) or fleet head office
 * (PATCH /companies/me/location). Drivers are matched to this pin.
 */
const LocationPanel = ({ profile, fleet }) => {
  const { user, fetchCurrentUser } = useAuth();
  const onboarding = readOnboarding(user?.email);
  const [address, setAddress] = useState(profile.address || onboarding.pickupAddress || onboarding.hqAddress || "");
  const [pin, setPin] = useState(profile.coords || null);
  const [recenter, setRecenter] = useState(null);
  const [state, setState] = useState({ saving: false, error: "", saved: "", locating: false, note: "" });
  const onPin = useCallback((p) => {
    setPin(p);
    setState((s) => ({ ...s, saved: "", note: "" }));
  }, []);

  // Browser geolocation only fills the pin on this page — nothing is sent to
  // the server until the user presses Save (PATCH /businesses/me/location).
  const locate = useCallback(({ auto = false } = {}) => {
    if (!navigator.geolocation) {
      if (!auto) setState((s) => ({ ...s, error: "Your browser can't share its location." }));
      return;
    }
    setState((s) => ({ ...s, locating: true, error: "", note: "" }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPin(p);
        setRecenter(p);
        setState((s) => ({ ...s, locating: false, saved: "", note: "Pin placed at your current location. Drag it onto your shop's door if needed, then save." }));
      },
      (err) =>
        setState((s) => ({
          ...s,
          locating: false,
          // Saying no is fine — the map still works by hand.
          note: err.code === 1 ? "Location access is off. Tap the map to drop the pin on your shop instead." : "",
          error: err.code === 1 ? "" : "We couldn't get your location. Drop the pin on the map instead.",
        })),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  // First visit with no saved pickup point: offer the browser's location
  // straight away. The browser asks the user first; declining is fine.
  const asked = useRef(false);
  useEffect(() => {
    if (fleet || profile.coords || asked.current) return;
    asked.current = true;
    const permissions = navigator.permissions?.query?.({ name: "geolocation" });
    if (!permissions) return locate({ auto: true });
    permissions
      .then((status) => {
        if (status.state === "denied") setState((s) => ({ ...s, note: "Location access is blocked for this site. Tap the map to drop the pin on your shop." }));
        else locate({ auto: true });
      })
      .catch(() => locate({ auto: true }));
  }, [fleet, profile.coords, locate]);

  const save = async () => {
    if (!pin) return setState((s) => ({ ...s, error: "Drop a pin on your shop's door first." }));
    if (!address.trim()) return setState((s) => ({ ...s, error: "Enter the address drivers should look for." }));
    setState((s) => ({ ...s, saving: true, error: "", saved: "", note: "" }));
    try {
      const body = { latitude: Number(pin.lat.toFixed(6)), longitude: Number(pin.lng.toFixed(6)), address: address.trim() };
      await (fleet ? updateCompanyLocation(body) : updateStoreLocation(body));
      await fetchCurrentUser().catch(() => null);
      setState((s) => ({ ...s, saving: false, saved: "Location saved." }));
    } catch (err) {
      setState((s) => ({ ...s, saving: false, error: err.message }));
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-[17px] font-semibold">{fleet ? "Head office" : "Pickup address"}</h2>
      <p className="text-xs text-gray">{fleet ? "Where your company is based." : "Drivers collect your orders from this pin."}</p>

      <FormField label="Address" className="mt-4">
        <input className={fieldClass} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Al Rawdah, Prince Sultan St, Jeddah" />
      </FormField>

      <PinMap value={pin} onChange={onPin} center={profile.coords || DEFAULT_CENTER} recenterOn={recenter} pinZoom={PIN_ZOOM} className="mt-4 h-[280px]" />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-gray">
        <span>{pin ? `Pin at ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)} — drag it to the exact door.` : "Tap the map to drop a pin on your door."}</span>
        <button type="button" onClick={() => locate()} disabled={state.locating} className="inline-flex items-center gap-1.5 font-semibold text-black hover:underline disabled:opacity-50">
          <LocateFixed size={14} /> {state.locating ? "Locating…" : "Use my current location"}
        </button>
      </div>

      {state.note && <p role="status" className="mt-3 rounded-lg bg-canvas px-3 py-2 text-[13px] text-black/80">{state.note}</p>}
      {state.error && <p role="alert" className="mt-3 text-sm text-alert">{state.error}</p>}
      {state.saved && <p role="status" className="mt-3 text-sm text-brand-ink">{state.saved}</p>}
      <div className="mt-5 flex gap-2">
        <Button onClick={save} disabled={state.saving}>
          {state.saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </Card>
  );
};

export default LocationPanel;
