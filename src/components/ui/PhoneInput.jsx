import React, { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { DIAL_CODES, Flag } from "../auth/AuthKit";

/** Dashboard-styled phone input: flag + dial code dropdown | number. */
const PhoneInput = ({ dial, onDialChange, value, onChange, invalid, readOnlyDial = false, ...props }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = DIAL_CODES.find((d) => d.code === dial) || DIAL_CODES[0];

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div
      ref={ref}
      className={`relative flex h-11 items-center rounded-xl border bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 ${
        invalid ? "border-alert" : "border-line"
      }`}
    >
      <button
        type="button"
        disabled={readOnlyDial}
        onClick={() => setOpen((v) => !v)}
        aria-label={`Country code ${current.code}`}
        aria-expanded={open}
        className="flex h-full shrink-0 items-center gap-1.5 border-r border-line pl-3 pr-2.5 text-sm disabled:cursor-default"
      >
        <Flag iso={current.iso} />
        {current.code}
        {!readOnlyDial && <ChevronDown size={13} className="text-gray" />}
      </button>
      <input
        type="tel"
        inputMode="tel"
        dir="ltr"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-gray/70"
        {...props}
      />
      {open && (
        <ul className="absolute left-0 top-[calc(100%+4px)] z-40 max-h-60 w-56 overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-lg">
          {DIAL_CODES.map((d) => (
            <li key={d.code}>
              <button
                type="button"
                onClick={() => {
                  onDialChange(d.code);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-canvas"
              >
                <Flag iso={d.iso} /> <span className="w-11">{d.code}</span> <span className="truncate text-gray">{d.country}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default PhoneInput;
