import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Lock, Mail } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout";
import { AUTH_IMAGES } from "../components/auth/authAssets";
import {
  AuthHeader,
  AuthTitle,
  ErrorBanner,
  GoogleButton,
  OrDivider,
  PasswordField,
  PrimaryButton,
  RoleSwitch,
  TextField,
  TextLink,
} from "../components/auth/AuthKit";
import { useAuth } from "../context/AuthContext";
import { signInWithGoogle } from "../config/firebase";
import { ROLES, rememberLoginRole, rememberedLoginRole, routeAfterAuth } from "../utils/roles";

const COPY = {
  [ROLES.FLEET_OWNER]: {
    subtitle: "Sign in to manage your drivers, orders and routes.",
    prompt: "New delivery company?",
    cta: "Register your company",
    signupType: "company",
    hero: AUTH_IMAGES.loginCompany,
  },
  [ROLES.SMALL_BUSINESS]: {
    subtitle: "Sign in to send orders and follow every delivery.",
    prompt: "New business?",
    cta: "Register your business",
    signupType: "business",
    hero: AUTH_IMAGES.loginBusiness,
  },
};

// Design order: Delivery company first, Business owner second.
const ROLE_OPTIONS = [
  { value: ROLES.FLEET_OWNER, label: "Delivery company", hint: "I deliver orders" },
  { value: ROLES.SMALL_BUSINESS, label: "Business owner", hint: "I send orders" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d{8,15}$/;

const validate = ({ identifier, password }) => {
  const errors = {};
  const id = identifier.trim();
  if (!id) errors.identifier = "Enter your email or phone number.";
  else if (!EMAIL_RE.test(id) && !PHONE_RE.test(id.replace(/[\s-]/g, ""))) errors.identifier = "Enter a valid email or phone number.";
  if (!password) errors.password = "Enter your password.";
  return errors;
};

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, isLoading, login, googleLogin } = useAuth();

  const [role, setRole] = useState(rememberedLoginRole);
  const [values, setValues] = useState({ identifier: location.state?.email || "", password: "" });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [wrongRole, setWrongRole] = useState(null); // the account's real type when it doesn't match the tab
  const notice = location.state?.notice || "";
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const copy = COPY[role];

  useEffect(() => {
    if (!isLoading && isAuthenticated && localStorage.getItem("token")) navigate(routeAfterAuth(user), { replace: true });
  }, [isLoading, isAuthenticated, user, navigate]);

  const chooseRole = (next) => {
    setRole(next);
    rememberLoginRole(next);
    setWrongRole(null);
  };

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setApiError("");
    setWrongRole(null);
    setSubmitting(true);
    const identifier = values.identifier.trim();
    const result = await login(EMAIL_RE.test(identifier) ? identifier.toLowerCase() : identifier.replace(/[\s-]/g, ""), values.password, false, { expectRole: role });
    setSubmitting(false);
    if (result.success) navigate(routeAfterAuth(result.user), { replace: true });
    else if (result.wrongRole) setWrongRole(result.wrongRole);
    else setApiError(result.message);
  };

  const continueWithGoogle = async () => {
    setApiError("");
    setWrongRole(null);
    setGoogleLoading(true);
    try {
      const google = await signInWithGoogle();
      if (!google) return; // picker closed
      const result = await googleLogin(google.idToken, { expectRole: role });
      if (result.success) navigate(routeAfterAuth(result.user), { replace: true });
      else if (result.wrongRole) setWrongRole(result.wrongRole);
      else if (result.needsSignup) {
        // No RouteX account for this Google email yet: finish sign-up with it.
        navigate(`/register?type=${copy.signupType}`, { state: { google } });
      } else setApiError(result.message);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AuthLayout hero={copy.hero} heroAlt="">
      <AuthHeader />
      <AuthTitle line1="Welcome" line2="back." subtitle={copy.subtitle} />

      <RoleSwitch value={role} onChange={chooseRole} options={ROLE_OPTIONS} />

      <ErrorBanner>{apiError}</ErrorBanner>
      {wrongRole && (
        <div role="alert" className="mb-4 rounded-lg border border-alert/30 bg-alert-soft px-3.5 py-2.5 text-sm text-alert">
          {wrongRole === ROLES.FLEET_OWNER
            ? "This account is registered as a delivery company, not a business."
            : "This account is registered as a business, not a delivery company."}{" "}
          <button
            type="button"
            onClick={() => chooseRole(wrongRole === ROLES.FLEET_OWNER ? ROLES.FLEET_OWNER : ROLES.SMALL_BUSINESS)}
            className="font-semibold underline underline-offset-2"
          >
            Sign in as {wrongRole === ROLES.FLEET_OWNER ? "a delivery company" : "a business owner"}
          </button>
        </div>
      )}
      {notice && !apiError && (
        <p role="status" className="mb-4 rounded-lg bg-brand-soft px-3.5 py-2.5 text-sm text-brand-ink">
          {notice}
        </p>
      )}

      <form onSubmit={submit} noValidate className="flex flex-col gap-[clamp(0.75rem,2vh,1.1rem)]">
        <TextField
          label="Email"
          icon={Mail}
          type="text"
          name="identifier"
          autoComplete="username"
          placeholder="Enter email or phone number"
          value={values.identifier}
          onChange={set("identifier")}
          error={errors.identifier}
        />
        <div>
          <PasswordField
            icon={Lock}
            name="password"
            autoComplete="current-password"
            placeholder="Enter password"
            value={values.password}
            onChange={set("password")}
            error={errors.password}
          />
          <div className="mt-[clamp(0.75rem,2.2vh,1.4rem)] flex justify-end">
            <TextLink to="/email-forgot-password">Forget Password?</TextLink>
          </div>
        </div>
        <PrimaryButton loading={submitting} loadingText="Logging in…" className="mt-[clamp(0.25rem,1.2vh,0.75rem)]">
          Log in
        </PrimaryButton>
      </form>

      <OrDivider />
      <GoogleButton onClick={continueWithGoogle} loading={googleLoading} />

      <p className="mt-[clamp(1rem,2.6vh,1.6rem)] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13px] text-black/80">
        {copy.prompt}
        <TextLink to={`/register?type=${copy.signupType}`}>{copy.cta}</TextLink>
      </p>
    </AuthLayout>
  );
};

export default Login;
