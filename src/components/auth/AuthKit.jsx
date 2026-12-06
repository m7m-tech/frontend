import React, { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, ChevronDown, Eye, EyeOff } from "lucide-react";
import RouteXLogo from "../layout/RouteXLogo";

// Building blocks for the auth screens, matched to the design: 48px fields
// with a left icon, 13px labels, lime primary button, pill chips.

export const AuthHeader = ({ onBack, steps, step }) => (
  <div className="relative mb-[clamp(0.75rem,2vh,1.25rem)] flex items-center justify-between">
    {onBack && (
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="absolute -left-9 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-black hover:bg-black/5 max-sm:static max-sm:mr-2 max-sm:translate-y-0"
      >
        <ArrowLeft size={20} strokeWidth={1.75} />
      </button>
    )}
    <RouteXLogo className="mr-auto h-[19px] w-auto" />
    {steps > 1 && <StepBars total={steps} current={step} />}
  </div>
);

export const StepBars = ({ total, current }) => (
  <div className="flex items-center gap-2" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current} aria-label={`Step ${current} of ${total}`}>
    {Array.from({ length: total }).map((_, i) => (
      <span
        key={i}
        className={`h-[3px] rounded-full transition-colors duration-300 ${total > 2 ? "w-11" : "w-[70px]"} ${i < current ? "bg-brand" : "bg-[#E2E2DE]"}`}
      />
    ))}
  </div>
);

export const StepDots = ({ total = 3, current }) => (
  <div className="flex justify-center gap-2" aria-label={`Step ${current} of ${total}`}>
    {Array.from({ length: total }).map((_, i) => (
      <span key={i} className={`h-2 w-2 rounded-full ${i + 1 === current ? "bg-brand" : "bg-[#D9D9D9]"}`} />
    ))}
  </div>
);

export const AuthTitle = ({ line1, line2, subtitle }) => (
  <div className="mb-[clamp(0.9rem,2.4vh,1.5rem)]">
    <h1 className="text-[clamp(2.1rem,5.2vh,2.75rem)] font-bold leading-[1.12] tracking-[-0.02em] text-black">
      {line1}
      <br />
      <span className="text-brand">{line2}</span>
    </h1>
    {subtitle && <p className="mt-2 text-[15px] leading-snug text-black/85">{subtitle}</p>}
  </div>
);

export const ErrorBanner = ({ children }) =>
  children ? (
    <div role="alert" className="mb-4 rounded-lg border border-alert/25 bg-alert-soft px-3.5 py-2.5 text-sm text-alert">
      {children}
    </div>
  ) : null;

const fieldBox = (error) =>
  `flex h-12 w-full items-center gap-3 rounded-lg border bg-white px-3.5 transition focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${
    error ? "border-alert ring-2 ring-alert/15" : "border-[#D6D6D2]"
  }`;

const inputCls = "h-full min-w-0 flex-1 bg-transparent text-sm text-black outline-none placeholder:text-[#9A9A96]";

export const FieldShell = ({ label, hint, error, htmlFor, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    {label && (
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-black">
        {label} {hint && <span className="font-normal text-[#9A9A96]">{hint}</span>}
      </label>
    )}
    {children}
    {error && <p className="text-xs text-alert">{error}</p>}
  </div>
);

export const TextField = ({ label, hint, icon: Icon, error, className, inputRef, ...props }) => {
  const id = useId();
  return (
    <FieldShell label={label} hint={hint} error={error} htmlFor={id} className={className}>
      <div className={fieldBox(error)}>
        {Icon && <Icon size={18} strokeWidth={1.6} className="shrink-0 text-[#9A9A96]" aria-hidden="true" />}
        <input id={id} ref={inputRef} aria-invalid={Boolean(error)} className={inputCls} {...props} />
      </div>
    </FieldShell>
  );
};

export const PasswordField = ({ label = "Password", icon: Icon, error, ...props }) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell label={label} error={error} htmlFor={id}>
      <div className={fieldBox(error)}>
        {Icon && <Icon size={18} strokeWidth={1.6} className="shrink-0 text-[#9A9A96]" aria-hidden="true" />}
        <input id={id} type={visible ? "text" : "password"} aria-invalid={Boolean(error)} className={inputCls} {...props} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="shrink-0 text-[#9A9A96] hover:text-black"
        >
          {visible ? <EyeOff size={18} strokeWidth={1.6} /> : <Eye size={18} strokeWidth={1.6} />}
        </button>
      </div>
    </FieldShell>
  );
};

// ---- Phone ------------------------------------------------------------------

export const DIAL_CODES = [
  { code: "+966", iso: "SA", country: "Saudi Arabia" },
  { code: "+971", iso: "AE", country: "United Arab Emirates" },
  { code: "+974", iso: "QA", country: "Qatar" },
  { code: "+965", iso: "KW", country: "Kuwait" },
  { code: "+973", iso: "BH", country: "Bahrain" },
  { code: "+968", iso: "OM", country: "Oman" },
  { code: "+962", iso: "JO", country: "Jordan" },
  { code: "+20", iso: "EG", country: "Egypt" },
  { code: "+970", iso: "PS", country: "Palestine" },
];

export const countryForDial = (code) => DIAL_CODES.find((d) => d.code === code)?.country || "Saudi Arabia";

/** "+966" + national number without its leading 0. */
export const fullPhone = (dial, number) => `${dial}${String(number).replace(/\D/g, "").replace(/^0+/, "")}`;

/** Splits a stored "+96655..." back into { dial, number }. */
export const splitPhone = (value) => {
  const s = String(value || "").replace(/\s/g, "");
  const match = [...DIAL_CODES].sort((a, b) => b.code.length - a.code.length).find((d) => s.startsWith(d.code));
  return match ? { dial: match.code, number: s.slice(match.code.length) } : { dial: "+966", number: s.replace(/^\+/, "") };
};

export const Flag = ({ iso }) =>
  iso === "SA" ? (
    <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true" className="shrink-0 rounded-[2px]">
      <rect width="20" height="14" fill="#006C35" />
      <path d="M5 5.2h10M6 6.6h8" stroke="#fff" strokeWidth=".8" strokeLinecap="round" />
      <path d="M6 9.6h7.5" stroke="#fff" strokeWidth=".7" strokeLinecap="round" />
    </svg>
  ) : (
    <span className="grid h-[14px] w-5 shrink-0 place-items-center rounded-[2px] bg-[#E9E9E5] text-[8px] font-bold text-black/70" aria-hidden="true">
      {iso}
    </span>
  );

const usePopover = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
};

export const PhoneField = ({ label = "Phone Number", dial, onDialChange, error, ...props }) => {
  const id = useId();
  const { open, setOpen, ref } = usePopover();
  const current = DIAL_CODES.find((d) => d.code === dial) || DIAL_CODES[0];
  return (
    <FieldShell label={label} error={error} htmlFor={id}>
      <div ref={ref} className={`relative ${fieldBox(error)} gap-0 px-0`}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Country code ${current.code}`}
          className="flex h-full shrink-0 items-center gap-1.5 border-r border-[#E2E2DE] pl-3 pr-2.5 text-sm text-black"
        >
          <Flag iso={current.iso} />
          {current.code}
          <ChevronDown size={14} className={`text-[#9A9A96] transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        <input id={id} type="tel" inputMode="tel" dir="ltr" aria-invalid={Boolean(error)} className={`${inputCls} px-3`} {...props} />
        {open && (
          <ul role="listbox" className="absolute left-0 top-[calc(100%+4px)] z-30 max-h-60 w-56 overflow-y-auto rounded-lg border border-line bg-white py-1 shadow-lg">
            {DIAL_CODES.map((d) => (
              <li key={d.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={d.code === dial}
                  onClick={() => {
                    onDialChange(d.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-canvas ${d.code === dial ? "font-semibold" : ""}`}
                >
                  <Flag iso={d.iso} />
                  <span className="w-11">{d.code}</span>
                  <span className="truncate text-gray">{d.country}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </FieldShell>
  );
};

// ---- Choice controls ----------------------------------------------------------

export const ChipGroup = ({ label, options, value, onChange, multiple = false, onAdd, addLabel = "+ Add", error }) => {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const selected = multiple ? value : [value];
  const toggle = (opt) => {
    if (!multiple) return onChange(value === opt ? "" : opt);
    onChange(value.includes(opt) ? value.filter((v) => v !== opt) : [...value, opt]);
  };
  const commit = () => {
    const v = draft.trim();
    if (v) onAdd?.(v);
    setDraft("");
    setAdding(false);
  };
  return (
    <FieldShell label={label} error={error}>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(opt)}
              className={`rounded-full border px-3 py-1.5 text-[13px] transition ${
                on ? "border-brand bg-brand-soft font-medium text-black" : "border-[#D6D6D2] bg-white text-black hover:border-black/40"
              }`}
            >
              {opt}
            </button>
          );
        })}
        {onAdd &&
          (adding ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commit();
                }
                if (e.key === "Escape") setAdding(false);
              }}
              placeholder="City name"
              className="w-28 rounded-full border border-brand px-3 py-1.5 text-[13px] outline-none"
            />
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-0.5 rounded-full border border-[#D6D6D2] bg-white px-3 py-1.5 text-[13px] hover:border-black/40">
              {addLabel}
            </button>
          ))}
      </div>
    </FieldShell>
  );
};

export const OptionGrid = ({ label, options, value, onChange, error }) => (
  <FieldShell label={label} error={error}>
    <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          role="radio"
          aria-checked={value === opt}
          onClick={() => onChange(opt)}
          className={`h-9 rounded-md border text-[13px] transition ${
            value === opt ? "border-brand bg-brand-soft font-medium" : "border-[#D6D6D2] bg-white hover:border-black/40"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  </FieldShell>
);

/** "I'm signing in as" — Delivery company / Business owner. */
export const RoleSwitch = ({ value, onChange, options }) => (
  <div className="mb-5">
    <p className="mb-1.5 text-[13px] font-medium text-black">I'm signing in as</p>
    <div role="radiogroup" aria-label="I'm signing in as" className="grid grid-cols-2 gap-1 rounded-lg border border-[#D6D6D2] bg-white p-1">
      {options.map((opt) => {
        const on = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(opt.value)}
            className={`rounded-md px-2 py-1.5 text-center leading-tight transition ${on ? "bg-brand text-black" : "text-[#8A8A85] hover:text-black"}`}
          >
            <span className={`block text-[13px] ${on ? "font-semibold" : ""}`}>{opt.label}</span>
            <span className="block text-[10px]">{opt.hint}</span>
          </button>
        );
      })}
    </div>
  </div>
);

export const PrimaryButton = ({ children, loading, loadingText, className = "", ...props }) => (
  <button
    type="submit"
    disabled={loading || props.disabled}
    className={`flex h-12 w-full items-center justify-center rounded-lg bg-brand text-[15px] font-medium text-black transition hover:bg-secondary active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    {...props}
  >
    {loading ? (
      <span className="flex items-center gap-2">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/25 border-t-black" aria-hidden="true" />
        {loadingText}
      </span>
    ) : (
      children
    )}
  </button>
);

export const OrDivider = () => (
  <div className="my-[clamp(0.9rem,2.4vh,1.4rem)] flex items-center gap-3 text-xs text-[#8A8A85]">
    <span className="h-px flex-1 bg-[#D6D6D2]" />
    or
    <span className="h-px flex-1 bg-[#D6D6D2]" />
  </div>
);

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

export const GoogleButton = ({ onClick, loading, label = "Continue with Google" }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading}
    className="flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-[#D6D6D2] bg-white text-[15px] text-black transition hover:bg-canvas disabled:cursor-wait disabled:opacity-60"
  >
    {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/20 border-t-black" aria-hidden="true" /> : <GoogleMark />}
    {loading ? "Connecting to Google…" : label}
  </button>
);

export const TextLink = ({ to, onClick, children, className = "" }) =>
  to ? (
    <Link to={to} className={`link-underline text-[13px] font-medium text-black ${className}`}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={`link-underline text-[13px] font-medium text-black disabled:opacity-50 ${className}`}>
      {children}
    </button>
  );

// ---- Password criteria ---------------------------------------------------------

export const PASSWORD_RULES = [
  { key: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { key: "upper", label: "Includes an uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { key: "number", label: "Includes a number", test: (p) => /[0-9]/.test(p) },
  { key: "special", label: "Includes a special character", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export const passwordIsStrong = (p) => PASSWORD_RULES.every((r) => r.test(p));

export const PasswordCriteria = ({ password }) => (
  <ul className="flex flex-col gap-2 pl-1" aria-label="Password requirements">
    {PASSWORD_RULES.map((r) => {
      const met = r.test(password);
      return (
        <li key={r.key} className="flex items-center gap-2.5 text-[13px] text-black">
          <span
            className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border transition ${met ? "border-brand bg-brand" : "border-[#BDBDB8]"}`}
            aria-hidden="true"
          >
            {met && <Check size={11} strokeWidth={3} className="text-white" />}
          </span>
          {r.label}
          <span className="sr-only">{met ? "(met)" : "(not met)"}</span>
        </li>
      );
    })}
  </ul>
);

// ---- 6-digit code --------------------------------------------------------------

export const OtpInput = ({ value, onChange, onComplete, disabled }) => {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const setAt = (i, d) => {
    const next = digits.slice();
    next[i] = d;
    const joined = next.join("");
    onChange(joined);
    if (joined.length === 6 && !next.includes("")) onComplete?.(joined);
  };

  return (
    <div className="flex justify-between gap-2" onPaste={(e) => {
      e.preventDefault();
      const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
      if (!pasted) return;
      onChange(pasted);
      refs.current[Math.min(pasted.length, 5)]?.focus();
      if (pasted.length === 6) onComplete?.(pasted);
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(-1);
            setAt(i, v);
            if (v && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d && i > 0) {
              setAt(i - 1, "");
              refs.current[i - 1]?.focus();
            }
            if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
            if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
          }}
          className={`h-[52px] w-[52px] rounded-lg border bg-white text-center text-xl font-semibold text-black outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 ${
            d ? "border-brand" : "border-[#D6D6D2]"
          }`}
        />
      ))}
    </div>
  );
};
