import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import CheckEmailView from "../components/auth/CheckEmailView";
import { AUTH_IMAGES } from "../components/auth/authAssets";
import { StepDots } from "../components/auth/AuthKit";
import { forgotPassword, verifyResetOtp } from "../services/authService";
import { RESET_EMAIL_KEY } from "./ForgotPassword";

export const RESET_TOKEN_KEY = "resetToken";

/** Step 2 of 3 — POST /auth/verify-reset-otp → resetToken. */
const ResetCode = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || sessionStorage.getItem(RESET_EMAIL_KEY) || "";
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!email) navigate("/email-forgot-password", { replace: true });
  }, [email, navigate]);

  const verify = async (otp) => {
    if (verifying) return;
    setVerifying(true);
    setError("");
    try {
      const resetToken = await verifyResetOtp({ email, otp });
      if (!resetToken) throw new Error("The server didn't return a reset token. Please request a new code.");
      sessionStorage.setItem(RESET_TOKEN_KEY, resetToken);
      navigate("/reset-password", { state: { email, resetToken } });
    } catch (err) {
      setError(err.message || "The code is incorrect or expired.");
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    setError("");
    try {
      await forgotPassword(email);
      setNotice("A new code is on its way.");
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  return (
    <AuthLayout hero={AUTH_IMAGES.resetPassword} footer={<StepDots current={2} />}>
      <CheckEmailView
        email={email}
        onVerify={verify}
        onResend={resend}
        onChangeEmail={() => navigate("/email-forgot-password")}
        verifying={verifying}
        error={error}
        notice={notice}
      />
    </AuthLayout>
  );
};

export default ResetCode;
