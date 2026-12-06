import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Mail } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout";
import { AUTH_IMAGES } from "../components/auth/authAssets";
import { AuthHeader, AuthTitle, ErrorBanner, PrimaryButton, StepDots, TextField } from "../components/auth/AuthKit";
import { forgotPassword } from "../services/authService";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const RESET_EMAIL_KEY = "routex-reset-email";

/** Step 1 of 3 — POST /auth/forgot-password. */
const ForgotPassword = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => sessionStorage.getItem(RESET_EMAIL_KEY) || "");
  const [error, setError] = useState("");
  const [apiError, setApiError] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) return setError("Enter a valid email address.");
    setError("");
    setApiError("");
    setSending(true);
    try {
      await forgotPassword(value);
      sessionStorage.setItem(RESET_EMAIL_KEY, value);
      navigate("/password-email-verification", { state: { email: value } });
    } catch (err) {
      setApiError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthLayout hero={AUTH_IMAGES.resetPassword} footer={<StepDots current={1} />}>
      <AuthHeader />
      <AuthTitle line1="Forget your" line2="password?" subtitle="No worries. Enter your email address and we'll send you a verification code." />
      <ErrorBanner>{apiError}</ErrorBanner>
      <form onSubmit={submit} noValidate className="flex flex-col gap-[clamp(1rem,2.6vh,1.5rem)]">
        <TextField
          label="Email"
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="Enter email or phone number"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          error={error}
        />
        <PrimaryButton loading={sending} loadingText="Sending…">
          Send verification code
        </PrimaryButton>
      </form>
      <Link to="/login" className="mx-auto mt-[clamp(1rem,2.6vh,1.5rem)] flex w-fit items-center gap-2 text-sm font-medium text-black hover:underline">
        <ArrowLeft size={18} strokeWidth={1.75} /> Back to log in
      </Link>
    </AuthLayout>
  );
};

export default ForgotPassword;
