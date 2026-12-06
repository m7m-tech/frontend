import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AuthLayout, { SignupHeroOverlay } from "../components/auth/AuthLayout";
import CheckEmailView from "../components/auth/CheckEmailView";
import { AUTH_IMAGES } from "../components/auth/authAssets";
import { useAuth } from "../context/AuthContext";

const PENDING_KEY = "routex-pending-verification";

/** Sign-up activation — POST /auth/verify-otp, then the review screen. */
const EmailVerification = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { verifyEmail, resendOtp } = useAuth();

  const saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null");
    } catch {
      return null;
    }
  })();
  const email = location.state?.email || saved?.email || "";
  const role = location.state?.role || saved?.role;
  const formData = location.state?.formData || null;

  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!email) navigate("/register", { replace: true });
    else sessionStorage.setItem(PENDING_KEY, JSON.stringify({ email, role }));
  }, [email, role, navigate]);

  const verify = async (otp) => {
    if (verifying) return;
    setVerifying(true);
    setError("");
    const result = await verifyEmail(email, otp);
    setVerifying(false);
    if (!result.success) return setError(result.message);
    sessionStorage.removeItem(PENDING_KEY);
    // Signed in by the OTP response → review screen reads the live status;
    // otherwise the account is active and the user signs in normally.
    if (result.signedIn) navigate("/account-under-review", { replace: true });
    else navigate("/login", { replace: true, state: { email, notice: "Your email is verified. Log in to follow your application." } });
  };

  const resend = async () => {
    const result = await resendOtp(email);
    if (!result.success) setError(result.message);
    return result.success;
  };

  return (
    <AuthLayout hero={AUTH_IMAGES.signup} heroOverlay={<SignupHeroOverlay />}>
      <CheckEmailView
        email={email}
        onVerify={verify}
        onResend={resend}
        onChangeEmail={() => navigate(`/register?type=${role === "FLEET_OWNER" ? "company" : "business"}`, { state: { formData } })}
        verifying={verifying}
        error={error}
      />
    </AuthLayout>
  );
};

export default EmailVerification;
