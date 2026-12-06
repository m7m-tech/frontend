import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "./kit";

const useDialog = (open, onClose) => {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Depends on `open` only — callers pass inline onClose handlers.
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const onKey = (e) => e.key === "Escape" && onCloseRef.current?.();
    document.addEventListener("keydown", onKey);
    const panel = panelRef.current;
    (panel?.querySelector("input, select, textarea") || panel?.querySelector("button"))?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);
  return panelRef;
};

const Backdrop = ({ onClose, children }) =>
  createPortal(
    <div className="fixed inset-0 z-[1300] flex items-end justify-center bg-black/25 p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      {children}
    </div>,
    document.body
  );

/** General dialog: title, scrollable body, optional footer actions. */
const Modal = ({ open, onClose, title, description, children, footer, width = "max-w-lg" }) => {
  const titleId = useId();
  const panelRef = useDialog(open, onClose);
  if (!open) return null;
  return (
    <Backdrop onClose={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex max-h-[92dvh] w-full ${width} flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-5">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-black">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[13px] text-gray">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-gray hover:bg-canvas hover:text-black">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 pb-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </Backdrop>
  );
};

export default Modal;

/** Two-button confirmation, e.g. "Unlink Red Sea Express?". */
export const ConfirmDialog = ({ open, onClose, onConfirm, title, children, cancelLabel = "Cancel", confirmLabel, tone = "danger", pending, error }) => {
  const titleId = useId();
  const panelRef = useDialog(open, onClose);
  if (!open) return null;
  return (
    <Backdrop onClose={onClose}>
      <div ref={panelRef} role="alertdialog" aria-modal="true" aria-labelledby={titleId} className="relative w-full max-w-[400px] rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl">
        <h2 id={titleId} className="text-xl font-semibold text-black">
          {title}
        </h2>
        <div className="mt-2 text-[13px] leading-relaxed text-gray">{children}</div>
        {error && (
          <p role="alert" className="mt-3 text-xs text-alert">
            {error}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} disabled={pending}>
            {pending ? "Working…" : confirmLabel}
          </Button>
        </div>
      </div>
    </Backdrop>
  );
};
