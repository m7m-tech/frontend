import React, { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, ChevronDown, ChevronLeft, Search } from "lucide-react";
import { statusMeta } from "../../utils/orderStatus";
import { initialsOf } from "../../services/companyService";

// Dashboard building blocks, matched to the design: white 16px-radius cards
// on a warm grey canvas, pill buttons, outlined status pills.

export const Card = ({ as: Tag = "section", className = "", children, ...rest }) => (
  <Tag className={`rounded-2xl border border-line bg-white ${className}`} {...rest}>
    {children}
  </Tag>
);

export const CardTitle = ({ children, action, className = "" }) => (
  <div className={`flex items-center justify-between gap-3 ${className}`}>
    <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-black">{children}</h2>
    {action}
  </div>
);

/** Small lime text link used for "See all", "Calendar", "Mark all as read". */
export const LimeLink = ({ to, onClick, children, className = "" }) => {
  const cls = `text-[13px] font-semibold text-brand hover:text-brand-ink ${className}`;
  return to ? (
    <Link to={to} className={cls}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  );
};

const BUTTON_VARIANTS = {
  primary: "bg-brand text-black hover:bg-secondary",
  outline: "border border-line bg-white text-black hover:bg-canvas",
  danger: "bg-alert text-white hover:brightness-95",
  "danger-outline": "border border-alert/60 bg-alert-soft/40 text-alert hover:bg-alert-soft",
  dark: "bg-black text-white hover:bg-deep",
  ghost: "text-black hover:bg-canvas",
};

export const Button = ({ variant = "primary", size = "md", className = "", children, to, ...rest }) => {
  const sizes = { sm: "h-9 px-4 text-[13px]", md: "h-11 px-5 text-sm", lg: "h-12 px-6 text-[15px]" };
  const cls = `inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${sizes[size]} ${BUTTON_VARIANTS[variant]} ${className}`;
  if (to)
    return (
      <Link to={to} className={cls} {...rest}>
        {children}
      </Link>
    );
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
};

export const BackButton = ({ to, label = "Back" }) => {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => (to ? navigate(to) : navigate(-1))}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-white text-black hover:bg-canvas"
    >
      <ChevronLeft size={18} />
    </button>
  );
};

/** Page heading: big title, grey subtitle, optional back button and actions. */
export const PageHeader = ({ title, subtitle, back, actions, children, className = "" }) => (
  <div className={`mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 ${className}`}>
    {back && <BackButton to={typeof back === "string" ? back : undefined} />}
    <div className="mr-auto min-w-0">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[clamp(1.6rem,2.4vw,2rem)] font-semibold leading-tight tracking-[-0.02em] text-black">{title}</h1>
        {children}
      </div>
      {subtitle && <p className="mt-0.5 text-[13px] text-gray">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

const PILL_TONES = {
  blue: "border-st-blue/60 bg-st-blue-soft text-st-blue",
  amber: "border-st-amber/50 bg-st-amber-soft text-st-amber",
  violet: "border-st-violet/50 bg-st-violet-soft text-st-violet",
  green: "border-st-green/50 bg-st-green-soft text-st-green",
  red: "border-alert/60 bg-alert-soft text-alert",
  gray: "border-st-gray/40 bg-st-gray-soft text-st-gray",
};

export const Pill = ({ tone = "gray", dot = true, children, className = "" }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${PILL_TONES[tone]} ${className}`}>
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
    {children}
  </span>
);

export const StatusPill = ({ status }) => {
  const meta = statusMeta(status);
  return <Pill tone={meta.tone}>{meta.label}</Pill>;
};

export const SearchPill = ({ value, onChange, placeholder = "Search", className = "", onSubmit }) => (
  <form
    role="search"
    onSubmit={(e) => {
      e.preventDefault();
      onSubmit?.(value);
    }}
    className={`flex h-11 items-center gap-2.5 rounded-full border border-line bg-white px-4 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${className}`}
  >
    <Search size={17} className="shrink-0 text-gray" aria-hidden="true" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-gray/80"
    />
  </form>
);

/** Two-option switch used for payment and delivery day (lime thumb). */
export const Segmented = ({ options, value, onChange, className = "", label }) => (
  <div role="radiogroup" aria-label={label} className={`flex rounded-full border border-line bg-canvas/60 p-1 ${className}`}>
    {options.map((opt) => {
      const on = opt.value === value;
      return (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => onChange(opt.value)}
          className={`flex-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition ${on ? "bg-brand font-semibold text-black" : "text-gray hover:text-black"}`}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

export const Toggle = ({ checked, onChange, label, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${checked ? "bg-brand" : "bg-[#DADAD5]"}`}
  >
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
  </button>
);

export const Checkbox = ({ checked, onChange, label, disabled }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`grid h-5 w-5 place-items-center rounded-[5px] border transition disabled:cursor-not-allowed ${
      checked ? (disabled ? "border-brand/50 bg-brand/50" : "border-brand bg-brand") : "border-[#CFCFCA] bg-white"
    } ${disabled && !checked ? "opacity-50" : ""}`}
  >
    {checked && <Check size={13} strokeWidth={3} className="text-white" />}
  </button>
);

/** Square tile with an image, or initials when there's none. */
export const LogoTile = ({ src, name, size = 40, className = "" }) => (
  <span
    className={`grid shrink-0 place-items-center overflow-hidden rounded-[10px] border border-line bg-white text-xs font-semibold text-black ${className}`}
    style={{ width: size, height: size }}
  >
    {src ? <img src={src} alt="" className="h-full w-full object-contain" /> : initialsOf(name || "")}
  </span>
);

export const Avatar = ({ src, name, size = 36, className = "" }) => (
  <span
    className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-soft text-xs font-semibold text-brand-ink ring-2 ring-brand ${className}`}
    style={{ width: size, height: size }}
  >
    {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : initialsOf(name || "")}
  </span>
);

/** Pill-shaped dropdown ("Last 7 days ⌄", "Area: All ⌄"). */
export const Dropdown = ({ label, value, options, onChange, align = "left", className = "", multiple = false }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const isOn = (v) => (multiple ? value.includes(v) : value === v);
  const pick = (v) => {
    if (multiple) onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
    else {
      onChange(v);
      setOpen(false);
    }
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-full border border-line bg-white px-4 text-[13px] text-black hover:bg-canvas"
      >
        <span className="truncate">{label}</span>
        <ChevronDown size={15} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul
          id={id}
          role="listbox"
          aria-multiselectable={multiple || undefined}
          className={`absolute top-[calc(100%+6px)] z-40 max-h-72 min-w-[12rem] overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {options.map((opt) => (
            <li key={opt.value}>
              <button
                type="button"
                role="option"
                aria-selected={isOn(opt.value)}
                onClick={() => pick(opt.value)}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13px] hover:bg-canvas"
              >
                {opt.label}
                {isOn(opt.value) && <Check size={14} className="text-brand-ink" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Underlined tab strip with counts ("All 186 · Waiting 3 …"). */
export const Tabs = ({ tabs, value, onChange, className = "" }) => (
  <div role="tablist" className={`no-scrollbar flex gap-6 overflow-x-auto border-b border-line ${className}`}>
    {tabs.map((t) => {
      const on = t.key === value;
      return (
        <button
          key={t.key}
          role="tab"
          type="button"
          aria-selected={on}
          onClick={() => onChange(t.key)}
          className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 pb-2.5 text-sm transition ${
            on ? "border-black font-medium text-black" : "border-transparent text-gray hover:text-black"
          }`}
        >
          {t.label}
          {t.count !== undefined && <span className={on ? "text-black" : "text-gray"}>{t.count}</span>}
        </button>
      );
    })}
  </div>
);

/** Settings / insights left sub-navigation. */
export const SubNav = ({ items, value, onChange, className = "" }) => (
  <nav className={`flex gap-1 lg:flex-col ${className}`}>
    {items.map((it) => {
      const on = it.key === value;
      return (
        <button
          key={it.key}
          type="button"
          aria-current={on ? "page" : undefined}
          onClick={() => onChange(it.key)}
          className={`shrink-0 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
            on ? "border-brand bg-brand-soft font-semibold text-black" : "border-transparent text-black hover:bg-canvas"
          }`}
        >
          {it.label}
        </button>
      );
    })}
  </nav>
);

export const FormField = ({ label, hint, error, children, className = "" }) => (
  <label className={`flex flex-col gap-1.5 ${className}`}>
    <span className="text-[13px] text-black">
      {label} {hint && <span className="text-gray">{hint}</span>}
    </span>
    {children}
    {error && <span className="text-xs text-alert">{error}</span>}
  </label>
);

export const fieldClass =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-black outline-none transition placeholder:text-gray/70 focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-canvas/70 disabled:text-gray read-only:bg-canvas/40";

export const Note = ({ icon: Icon, children, className = "" }) => (
  <div className={`flex items-start gap-3 rounded-xl bg-canvas px-4 py-3 text-[13px] text-black/80 ${className}`}>
    {Icon && <Icon size={17} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />}
    <span>{children}</span>
  </div>
);
