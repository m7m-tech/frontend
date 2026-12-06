import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRightLeft, Briefcase, CalendarClock, FileText, Lock, Mail, MapPin } from "lucide-react";
import AuthLayout, { SignupHeroOverlay } from "../components/auth/AuthLayout";
import { AUTH_IMAGES } from "../components/auth/authAssets";
import {
  AuthHeader,
  AuthTitle,
  ChipGroup,
  ErrorBanner,
  OptionGrid,
  PasswordCriteria,
  PasswordField,
  PhoneField,
  PrimaryButton,
  TextField,
  TextLink,
  countryForDial,
  fullPhone,
  passwordIsStrong,
} from "../components/auth/AuthKit";
import { useAuth } from "../context/AuthContext";
import { ROLES, routeAfterAuth } from "../utils/roles";
import { saveOnboarding } from "../utils/onboarding";

const SELLS = ["Accessories", "Perfumes and beauty", "Clothes", "Home food", "Something else"];
const CHANNELS = ["Instagram", "WhatsApp", "TikTok", "Snapchat", "Salla or Zid", "My website"];
const WEEKLY = ["Under 20", "20-50", "50-150", "150+"];
const CITIES = ["Jeddah", "Makkah", "Riyadh", "Dammam"];
const FLEET_SIZES = ["1-10", "11-50", "51-200", "200+"];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TEN_DIGITS = /^\d{10}$/;
// Saudi national short address: 4 letters + 4 digits, e.g. RJAA 4721.
const SHORT_ADDRESS = /^[A-Za-z]{4}\s?\d{4}$/;
const digits = (v) => v.replace(/\D/g, "");
const today = () => new Date().toISOString().slice(0, 10);

const INITIAL = {
  firstName: "",
  lastName: "",
  email: "",
  dial: "+966",
  phone: "",
  password: "",
  // business owner
  businessName: "",
  sells: [],
  nationalId: "",
  pickupAddress: "",
  bizDial: "+966",
  bizPhone: "",
  channels: [],
  weeklyOrders: "",
  // delivery company
  companyName: "",
  crNumber: "",
  tgaNumber: "",
  tgaExpiry: "",
  hqAddress: "",
  cities: [],
  extraCities: [],
  fleetSize: "",
};

const validators = {
  account: (v, { google }) => {
    const e = {};
    if (!v.firstName.trim()) e.firstName = "Enter your first name.";
    if (!v.lastName.trim()) e.lastName = "Enter your last name.";
    if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email address.";
    if (digits(v.phone).replace(/^0+/, "").length < 7) e.phone = "Enter a valid phone number.";
    if (!google && !passwordIsStrong(v.password)) e.password = "Your password needs to meet all four rules below.";
    return e;
  },
  business: (v) => {
    const e = {};
    if (!v.businessName.trim()) e.businessName = "Enter your business name.";
    if (!TEN_DIGITS.test(digits(v.nationalId))) e.nationalId = "Enter the 10-digit ID number.";
    return e;
  },
  pickup: (v) => {
    const e = {};
    if (!SHORT_ADDRESS.test(v.pickupAddress.trim())) e.pickupAddress = "Enter a short address like RJAA 4721.";
    if (v.bizPhone && digits(v.bizPhone).replace(/^0+/, "").length < 7) e.bizPhone = "Enter a valid phone number.";
    return e;
  },
  company: (v) => {
    const e = {};
    if (!v.companyName.trim()) e.companyName = "Enter your company name.";
    if (!TEN_DIGITS.test(digits(v.crNumber))) e.crNumber = "Enter the 10-digit CR number.";
    if (!v.tgaNumber.trim()) e.tgaNumber = "Enter your TGA licence number.";
    if (!v.tgaExpiry) e.tgaExpiry = "Enter the licence expiry date.";
    else if (v.tgaExpiry <= today()) e.tgaExpiry = "The licence must still be valid.";
    if (!SHORT_ADDRESS.test(v.hqAddress.trim())) e.hqAddress = "Enter a short address like JEDA 4721.";
    if (v.cities.length === 0) e.cities = "Pick at least one city.";
    return e;
  },
};

const FLOWS = {
  [ROLES.SMALL_BUSINESS]: ["account", "business", "pickup"],
  [ROLES.FLEET_OWNER]: ["account", "company"],
};

const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { register, googleLogin, isAuthenticated, isLoading, user } = useAuth();

  const role = params.get("type") === "company" ? ROLES.FLEET_OWNER : ROLES.SMALL_BUSINESS;
  const isCompany = role === ROLES.FLEET_OWNER;
  const google = location.state?.google || null;
  const flow = FLOWS[role];

  const [step, setStep] = useState(1);
  const [values, setValues] = useState(() => ({
    ...INITIAL,
    ...(location.state?.formData || {}),
    ...(google
      ? { firstName: google.profile.firstName || "", lastName: google.profile.lastName || "", email: google.profile.email || "" }
      : {}),
    password: "",
  }));
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated && localStorage.getItem("token")) navigate(routeAfterAuth(user), { replace: true });
  }, [isLoading, isAuthenticated, user, navigate]);

  // Switching account type restarts the flow.
  useEffect(() => {
    setStep(1);
    setErrors({});
  }, [role]);

  const stage = flow[step - 1];
  const isLast = step === flow.length;

  const set = (field) => (eOrValue) => {
    const value = eOrValue?.target ? eOrValue.target.value : eOrValue;
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const cityOptions = useMemo(() => [...CITIES, ...values.extraCities], [values.extraCities]);

  const submitAll = async () => {
    setApiError("");
    setSubmitting(true);
    const email = values.email.trim().toLowerCase();
    const phone = fullPhone(values.dial, values.phone);
    const country = countryForDial(values.dial);
    const roleFields = isCompany
      ? {
          companyName: values.companyName.trim(),
          registrationNumber: digits(values.crNumber),
          tgaLicenseNumber: values.tgaNumber.trim(),
          tgaLicenseExpiryDate: values.tgaExpiry,
        }
      : { businessName: values.businessName.trim(), registrationNumber: digits(values.nationalId) };

    saveOnboarding(
      email,
      isCompany
        ? { hqAddress: values.hqAddress.trim().toUpperCase(), cities: values.cities, fleetSize: values.fleetSize }
        : {
            sells: values.sells,
            pickupAddress: values.pickupAddress.trim().toUpperCase(),
            businessPhone: values.bizPhone ? fullPhone(values.bizDial, values.bizPhone) : phone,
            channels: values.channels,
            weeklyOrders: values.weeklyOrders,
          }
    );

    if (google) {
      const result = await googleLogin(google.idToken, { role, details: { ...roleFields, phone, country } });
      setSubmitting(false);
      if (result.success) navigate(routeAfterAuth(result.user), { replace: true });
      else setApiError(result.message);
      return;
    }

    const result = await register({
      role,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email,
      phone,
      password: values.password,
      country,
      ...roleFields,
    });
    setSubmitting(false);
    if (result.success) {
      navigate("/verification", { state: { email, role, formData: { ...values, password: "" } } });
    } else {
      setApiError(result.message);
    }
  };

  const next = (e) => {
    e.preventDefault();
    const found = validators[stage](values, { google });
    setErrors(found);
    if (Object.keys(found).length) return;
    if (isLast) submitAll();
    else {
      if (stage === "business" && !values.bizPhone) setValues((v) => ({ ...v, bizPhone: v.phone, bizDial: v.dial }));
      setStep((s) => s + 1);
    }
  };

  const back = () => {
    setApiError("");
    setErrors({});
    if (step > 1) setStep((s) => s - 1);
    else navigate("/login");
  };

  const gap = "flex flex-col gap-[clamp(0.6rem,1.6vh,1rem)]";

  return (
    <AuthLayout hero={AUTH_IMAGES.signup} heroOverlay={<SignupHeroOverlay />}>
      <AuthHeader onBack={step > 1 ? back : undefined} steps={flow.length} step={step} />

      {stage === "account" && (
        <AuthTitle
          line1="Create your"
          line2="account."
          subtitle={`Enter your details to create your account. Next we'll ask about your ${isCompany ? "company" : "business"}.`}
        />
      )}
      {stage === "business" && (
        <AuthTitle
          line1="Tell us about"
          line2="your business."
          subtitle="Home businesses are welcome. A freelance document works just like a commercial registration."
        />
      )}
      {stage === "pickup" && <AuthTitle line1="Your pickup" line2="address." subtitle="Drivers collect your orders from this address." />}
      {stage === "company" && (
        <AuthTitle
          line1="Tell us about"
          line2="your company."
          subtitle="We check these with the Ministry of Commerce and the Transport General Authority."
        />
      )}

      <ErrorBanner>{apiError}</ErrorBanner>

      <form onSubmit={next} noValidate key={stage} className="animate-[panel-in_.25s_ease-out]">
        {stage === "account" && (
          <div className={gap}>
            <div className="grid grid-cols-2 gap-6">
              <TextField label="First name" placeholder="Adam" autoComplete="given-name" value={values.firstName} onChange={set("firstName")} error={errors.firstName} />
              <TextField label="Last name" placeholder="Almaidana" autoComplete="family-name" value={values.lastName} onChange={set("lastName")} error={errors.lastName} />
            </div>
            <TextField
              label="Email"
              icon={Mail}
              type="email"
              autoComplete="email"
              placeholder="Enter email or phone number"
              value={values.email}
              onChange={set("email")}
              error={errors.email}
              readOnly={Boolean(google)}
            />
            <PhoneField
              dial={values.dial}
              onDialChange={set("dial")}
              autoComplete="tel-national"
              placeholder="Enter phone number"
              value={values.phone}
              onChange={set("phone")}
              error={errors.phone}
            />
            {google ? (
              <p className="rounded-lg bg-brand-soft px-3.5 py-2.5 text-[13px] text-black/80">
                You're signing up with Google as <span className="font-medium text-black">{values.email}</span> — no password needed.
              </p>
            ) : (
              <>
                <PasswordField
                  icon={Lock}
                  autoComplete="new-password"
                  placeholder="Enter password"
                  value={values.password}
                  onChange={set("password")}
                  error={errors.password}
                />
                <PasswordCriteria password={values.password} />
              </>
            )}
          </div>
        )}

        {stage === "business" && (
          <div className={gap}>
            <TextField label="Business name" icon={Briefcase} placeholder="Enter the name your customers know" value={values.businessName} onChange={set("businessName")} error={errors.businessName} />
            <ChipGroup label="What do you sell?" options={SELLS} value={values.sells} onChange={set("sells")} multiple />
            <TextField
              label="Your national ID number"
              icon={FileText}
              inputMode="numeric"
              maxLength={10}
              placeholder="Enter the 10-digit ID number"
              value={values.nationalId}
              onChange={(e) => set("nationalId")(digits(e.target.value))}
              error={errors.nationalId}
            />
          </div>
        )}

        {stage === "pickup" && (
          <div className={gap}>
            <TextField
              label="Pickup national address"
              icon={ArrowRightLeft}
              placeholder="Enter the short address, like RJAA 4721"
              value={values.pickupAddress}
              onChange={set("pickupAddress")}
              error={errors.pickupAddress}
            />
            <PhoneField
              label="Business Phone Number"
              dial={values.bizDial}
              onDialChange={set("bizDial")}
              placeholder="Enter phone number"
              value={values.bizPhone}
              onChange={set("bizPhone")}
              error={errors.bizPhone}
            />
            <ChipGroup label="Where do you sell?" options={CHANNELS} value={values.channels} onChange={set("channels")} multiple />
            <OptionGrid label="Orders in a normal week" options={WEEKLY} value={values.weeklyOrders} onChange={set("weeklyOrders")} />
          </div>
        )}

        {stage === "company" && (
          <div className={gap}>
            <TextField label="Company Name" icon={Briefcase} placeholder="Enter your company or business name" value={values.companyName} onChange={set("companyName")} error={errors.companyName} />
            <TextField
              label="Commercial registration number"
              icon={FileText}
              inputMode="numeric"
              maxLength={10}
              placeholder="Enter the 10-digit CR number"
              value={values.crNumber}
              onChange={(e) => set("crNumber")(digits(e.target.value))}
              error={errors.crNumber}
            />
            <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
              <TextField label="TGA licence number" icon={FileText} placeholder="Enter your delivery licence number" value={values.tgaNumber} onChange={set("tgaNumber")} error={errors.tgaNumber} />
              <TextField label="Licence expiry" icon={CalendarClock} type="date" min={today()} value={values.tgaExpiry} onChange={set("tgaExpiry")} error={errors.tgaExpiry} />
            </div>
            <TextField label="Head office national address" icon={MapPin} placeholder="Enter the short address, like JEDA 4721" value={values.hqAddress} onChange={set("hqAddress")} error={errors.hqAddress} />
            <ChipGroup
              label="Cities you deliver in"
              options={cityOptions}
              value={values.cities}
              onChange={set("cities")}
              multiple
              addLabel="+ Add city"
              onAdd={(city) =>
                setValues((v) => ({
                  ...v,
                  extraCities: cityOptions.includes(city) ? v.extraCities : [...v.extraCities, city],
                  cities: v.cities.includes(city) ? v.cities : [...v.cities, city],
                }))
              }
              error={errors.cities}
            />
            <OptionGrid label="How many drivers do you have?" options={FLEET_SIZES} value={values.fleetSize} onChange={set("fleetSize")} />
          </div>
        )}

        <PrimaryButton loading={submitting} loadingText="Sending…" className="mt-[clamp(1.1rem,3vh,2rem)]">
          {isLast ? "Send for review" : "Continue"}
        </PrimaryButton>
      </form>

      {stage === "account" && (
        <p className="mt-[clamp(0.9rem,2.4vh,1.4rem)] flex items-center justify-center gap-3 text-[13px] text-black/80">
          Already have an account?
          <TextLink to="/login">Log in</TextLink>
        </p>
      )}
      {stage === "pickup" && (
        <p className="mt-[clamp(0.9rem,2.4vh,1.4rem)] text-center text-[13px] leading-relaxed text-black/80">
          By submitting this application, you agree to our
          <br />
          <a href="#terms" className="text-brand hover:underline">
            Terms of Service
          </a>{" "}
          and{" "}
          <a href="#privacy" className="text-brand hover:underline">
            Privacy Policy
          </a>
        </p>
      )}
    </AuthLayout>
  );
};

export default Register;
