import React, { useEffect, useState } from "react";
import { MailOpen } from "lucide-react";
import { AUTH_IMAGES } from "./authAssets";
import { AuthHeader, AuthTitle, ErrorBanner, OtpInput, PrimaryButton, TextLink } from "./AuthKit";

const RESEND_SECONDS = 30;

const Envelope = () =>
  AUTH_IMAGES.checkEmail ? (
    <img src={AUTH_IMAGES.checkEmail} alt="" className="mx-auto h-[clamp(5rem,13vh,7.5rem)] w-auto object-contain" />
  ) : (
    <div className="relative mx-auto grid h-[clamp(5rem,13vh,7.5rem)] w-[clamp(5rem,13vh,7.5rem)] place-items-center" aria-hidden="true">
      <span className="absolute left-18 top-1/4 h-1 w-4 -rotate-[30deg] rounded-full bg-brand" />
      <span className="absolute left-20 top-1/2 h-1 w-4 rounded-full bg-brand" />
      <span className="absolute bottom-5 left-19 h-1 w-4 rotate-[30deg] rounded-full bg-brand" />
      <MailOpen size={64} strokeWidth={1.25} className="text-black/75" />
    </div>
  );

/**
 * "Check your email." — 6 code boxes, resend countdown and a way back to
 * change the address. Shared by sign-up activation and password reset.
 */
const CheckEmailView = ({ email, onVerify, onResend, onChangeEmail, verifying, error, notice }) => {
  const [code, setCode] = useState("");
  const [seconds, setSeconds] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (seconds <= 0) return undefined;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const submit = (e) => {
    e?.preventDefault();
    if (code.length === 6) onVerify(code);
  };

  const resend = async () => {
    const ok = await onResend();
    if (ok) {
      setSeconds(RESEND_SECONDS);
      setCode("");
    }
  };

  return (
    <>
      <AuthHeader />
      <AuthTitle
        line1="Check your"
        line2="email."
        subtitle={
          <>
            We've sent a 6-digit code to your email
            <br />
            <span className="font-semibold text-black">{email}</span>
          </>
        }
      />

      <div className="mb-[clamp(1rem,3vh,2rem)]">
        <Envelope />
      </div>

      <ErrorBanner>{error}</ErrorBanner>
      {notice && (
        <p role="status" className="mb-4 rounded-lg bg-brand-soft px-3.5 py-2.5 text-sm text-brand-ink">
          {notice}
        </p>
      )}

      <form onSubmit={submit} noValidate>
        <OtpInput value={code} onChange={setCode} onComplete={(c) => onVerify(c)} disabled={verifying} />

        <div className="mt-[clamp(1rem,2.6vh,1.5rem)] text-center text-[13px] text-black/80">
          <p className="flex items-center justify-center gap-3">
            Didn't receive the code?
            <TextLink onClick={resend} className={seconds > 0 ? "pointer-events-none opacity-50" : ""}>
              Resend code
            </TextLink>
          </p>
          {seconds > 0 && (
            <p className="mt-1 tabular-nums text-black/60" aria-live="polite">
              (00:{String(seconds).padStart(2, "0")})
            </p>
          )}
        </div>

        {code.length === 6 && (
          <PrimaryButton loading={verifying} loadingText="Checking…" className="mt-5">
            Verify
          </PrimaryButton>
        )}
      </form>

      <div className="mt-[clamp(1.2rem,3.4vh,2.25rem)] text-center">
        <TextLink onClick={onChangeEmail}>Use a different email</TextLink>
      </div>
    </>
  );
};

export default CheckEmailView;
