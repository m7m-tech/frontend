import React, { useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useUpdateProfile } from "../../hooks/useProfile";
import { Button, Card, FormField, LogoTile, Note, Pill, fieldClass } from "../ui/kit";
import PhoneInput from "../ui/PhoneInput";
import { fullPhone, splitPhone } from "../auth/AuthKit";
import { displayName } from "../../services/companyService";
import { validateImage } from "../../services/profileService";
import { readOnboarding, saveOnboarding } from "../../utils/onboarding";
import { formatDate, maskId } from "../../utils/format";

const ReadOnly = ({ value, tag }) => (
  <div className={`${fieldClass} flex items-center justify-between bg-canvas/40 text-gray`}>
    <span className="truncate">{value || "—"}</span>
    {tag && <span className="text-xs font-semibold text-brand-ink">{tag}</span>}
  </div>
);

/** Business / company profile — PATCH /auth/profile (multipart). */
const ProfilePanel = ({ profile, fleet }) => {
  const { user } = useAuth();
  const { mutate, pending, error, resetError } = useUpdateProfile();
  const fileRef = useRef(null);
  const onboarding = readOnboarding(user?.email);

  const initial = () => {
    const { dial, number } = splitPhone(user?.phone);
    return {
      name: profile.name || "",
      sells: (onboarding.sells || []).join(", "),
      dial,
      phone: number,
      tgaLicenseNumber: profile.tgaLicenseNumber || "",
      tgaLicenseExpiryDate: profile.tgaLicenseExpiryDate?.slice?.(0, 10) || "",
    };
  };
  const [form, setForm] = useState(initial);
  const [logoError, setLogoError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => setForm(initial()), [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
    setSaved("");
  };

  const discard = () => {
    setForm(initial());
    resetError();
    setSaved("");
  };

  const save = async () => {
    const changes = {};
    const phone = fullPhone(form.dial, form.phone);
    if (phone !== user?.phone && form.phone) changes.phone = phone;
    if (fleet) {
      if (form.name.trim() && form.name.trim() !== profile.name) changes.companyName = form.name.trim();
      if (form.tgaLicenseNumber.trim() && form.tgaLicenseNumber.trim() !== profile.tgaLicenseNumber) changes.tgaLicenseNumber = form.tgaLicenseNumber.trim();
      if (form.tgaLicenseExpiryDate && form.tgaLicenseExpiryDate !== profile.tgaLicenseExpiryDate?.slice?.(0, 10)) changes.tgaLicenseExpiryDate = form.tgaLicenseExpiryDate;
    } else {
      saveOnboarding(user?.email, { sells: form.sells.split(",").map((s) => s.trim()).filter(Boolean) });
    }
    if (!Object.keys(changes).length) return setSaved("Changes saved.");
    const res = await mutate(changes);
    if (res.ok) setSaved("Changes saved.");
  };

  const changeLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const problem = validateImage(file);
    setLogoError(problem || "");
    if (problem) return;
    const res = await mutate({ profileImage: file });
    if (res.ok) setSaved("Logo updated.");
  };

  const approved = profile.status === "APPROVED";

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center gap-4 border-b border-line pb-5">
        <LogoTile src={profile.logo} name={profile.name} size={56} />
        <div className="mr-auto min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-[20px] font-semibold">{profile.name || displayName(user)}</h2>
            {approved && <Pill tone="green">Verified</Pill>}
          </div>
          {approved && <p className="text-xs text-gray">Approved by RouteX{profile.approvedAt ? ` on ${formatDate(profile.approvedAt)}` : ""}</p>}
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={changeLogo} />
        <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={pending}>
          Change logo
        </Button>
      </div>
      {logoError && <p role="alert" className="mt-3 text-xs text-alert">{logoError}</p>}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <FormField label={fleet ? "Company name" : "Business name"}>
          {fleet ? <input className={fieldClass} value={form.name} onChange={set("name")} /> : <ReadOnly value={profile.name} />}
        </FormField>
        {fleet ? (
          <FormField label="TGA licence number">
            <input className={fieldClass} value={form.tgaLicenseNumber} onChange={set("tgaLicenseNumber")} />
          </FormField>
        ) : (
          <FormField label="What you sell">
            <input className={fieldClass} value={form.sells} onChange={set("sells")} placeholder="Dates, coffee and nuts" />
          </FormField>
        )}
        <FormField label="Phone">
          <PhoneInput dial={form.dial} onDialChange={set("dial")} value={form.phone} onChange={set("phone")} />
        </FormField>
        <FormField label="Email">
          <ReadOnly value={user?.email} />
        </FormField>
        <FormField label={fleet ? "Commercial registration" : "Registration"}>
          <ReadOnly value={profile.registrationNumber ? (fleet ? profile.registrationNumber : maskId(profile.registrationNumber)) : null} tag={approved ? "Verified" : null} />
        </FormField>
        {fleet ? (
          <FormField label="TGA licence expiry">
            <input type="date" className={fieldClass} value={form.tgaLicenseExpiryDate} onChange={set("tgaLicenseExpiryDate")} />
          </FormField>
        ) : (
          <FormField label="Account holder">
            <ReadOnly value={displayName(user)} />
          </FormField>
        )}
      </div>

      <Note icon={FileText} className="mt-5">
        Registration details were checked when your account was approved. To change them, contact RouteX support and we'll review the new document.
      </Note>

      {error && <p role="alert" className="mt-3 text-sm text-alert">{error}</p>}
      {saved && !error && <p role="status" className="mt-3 text-sm text-brand-ink">{saved}</p>}
      <div className="mt-5 flex gap-2">
        <Button variant="outline" onClick={discard}>
          Discard
        </Button>
        <Button onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </Card>
  );
};

export default ProfilePanel;
