import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout";
import { AUTH_IMAGES } from "../components/auth/authAssets";
import {
  AuthHeader,
  AuthTitle,
  ErrorBanner,
  PasswordCriteria,
  PasswordField,
  PrimaryButton,
  StepDots,
  TextLink,
  passwordIsStrong,
} from "../components/auth/AuthKit";
import { resetPassword } from "../services/authService";
import { RESET_EMAIL_KEY } from "./ForgotPassword";
import { RESET_TOKEN_KEY } from "./ResetCode";

/** Step 3 of 3 — POST /auth/reset-password { resetToken, newPassword, confirmPassword }. */
const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const resetToken =
    location.state?.resetToken || new URLSearchParams(location.search).get("token") || sessionStorage.getItem(RESET_TOKEN_KEY);
  const email = location.state?.email || sessionStorage.getItem(RESET_EMAIL_KEY) || "";

  const [values, setValues] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!resetToken) navigate("/email-forgot-password", { replace: true });
  }, [resetToken, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!passwordIsStrong(values.password)) found.password = "Your password needs to meet all four rules below.";
    if (values.confirm !== values.password) found.confirm = "The passwords don't match.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    setApiError("");
    try {
      await resetPassword({ resetToken, newPassword: values.password, confirmPassword: values.confirm });
      sessionStorage.removeItem(RESET_TOKEN_KEY);
      sessionStorage.removeItem(RESET_EMAIL_KEY);
      navigate("/login", { replace: true, state: { email, notice: "Password updated. Log in with your new password." } });
    } catch (err) {
      setApiError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  return (
    <AuthLayout hero={AUTH_IMAGES.resetPassword} footer={<StepDots current={3} />}>
      <AuthHeader />
      <AuthTitle line1="Set a new" line2="password." subtitle="Choose a password you haven't used before on RouteX." />
      <ErrorBanner>{apiError}</ErrorBanner>
      <form onSubmit={submit} noValidate className="flex flex-col gap-[clamp(0.75rem,2vh,1.1rem)]">
        <PasswordField label="New password" icon={Lock} autoComplete="new-password" placeholder="Enter a new password" value={values.password} onChange={set("password")} error={errors.password} />
        <PasswordField label="Confirm new password" icon={Lock} autoComplete="new-password" placeholder="Repeat the new password" value={values.confirm} onChange={set("confirm")} error={errors.confirm} />
        <PasswordCriteria password={values.password} />
        <PrimaryButton loading={saving} loadingText="Saving…" className="mt-2">
          Update password
        </PrimaryButton>
      </form>
      <div className="mt-5 text-center">
        <TextLink to="/login">Back to log in</TextLink>
      </div>
    </AuthLayout>
  );
};

export default ResetPassword;
