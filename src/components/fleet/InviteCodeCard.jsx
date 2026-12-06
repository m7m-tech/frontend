import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Maximize2, RefreshCw, Send } from "lucide-react";
import Modal, { ConfirmDialog } from "../ui/Modal";
import { Button } from "../ui/kit";
import { copyText } from "./FleetKit";

const useQr = (value, width = 160) => {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let off = false;
    if (!value) return undefined;
    QRCode.toDataURL(value, { margin: 0, width, errorCorrectionLevel: "M", color: { dark: "#222222", light: "#00000000" } })
      .then((url) => !off && setSrc(url))
      .catch(() => !off && setSrc(null));
    return () => {
      off = true;
    };
  }, [value, width]);
  return value ? src : null;
};

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/**
 * Saves a print-ready PNG (1080×1350): who it's for, the QR, the code in big
 * letters and how to use it, so it works on paper or as a chat image too.
 */
export const downloadQrImage = async (code, company) => {
  await document.fonts?.ready;
  const W = 1080;
  const H = 1350;
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#EEF9DA";
  ctx.fillRect(0, 0, W, 300);

  ctx.textAlign = "center";
  ctx.fillStyle = "#222222";
  ctx.font = "700 52px Satoshi, system-ui, sans-serif";
  ctx.fillText(`Join ${company || "our fleet"}`, W / 2, 140, W - 120);
  ctx.fillStyle = "#4C8A00";
  ctx.font = "500 36px Satoshi, system-ui, sans-serif";
  ctx.fillText("on RouteX", W / 2, 205);

  const qrSrc = await QRCode.toDataURL(code, { margin: 1, width: 700, errorCorrectionLevel: "M", color: { dark: "#222222", light: "#FFFFFF" } });
  const qr = await loadImage(qrSrc);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, (W - 700) / 2, 340, 700, 700);

  ctx.fillStyle = "#222222";
  ctx.font = "700 96px ui-monospace, Menlo, Consolas, monospace";
  ctx.fillText(code, W / 2, 1160);
  ctx.fillStyle = "#737373";
  ctx.font = "400 34px Satoshi, system-ui, sans-serif";
  ctx.fillText("Enter this code in the RouteX driver app", W / 2, 1240, W - 120);

  const url = canvas.toDataURL("image/png");
  const a = Object.assign(document.createElement("a"), { href: url, download: `routex-invite-${code}.png` });
  document.body.appendChild(a);
  a.click();
  a.remove();
};

/** The QR big enough to scan from a screen, with a download button. */
export const QrDialog = ({ open, onClose, code, company }) => {
  const big = useQr(open ? code : null, 560);
  const [saving, setSaving] = useState(false);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Fleet invite QR code"
      description={`Drivers scan it or type the code to ask to join ${company || "your company"}.`}
      width="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="dark"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await downloadQrImage(code, company);
              } finally {
                setSaving(false);
              }
            }}
          >
            <Download size={16} /> {saving ? "Saving…" : "Download image"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-brand bg-white p-5">
        {big ? (
          <img src={big} alt={`QR code for invite code ${code}`} className="aspect-square w-full max-w-[280px] [image-rendering:pixelated]" />
        ) : (
          <div className="skeleton aspect-square w-full max-w-[280px] rounded-xl" aria-hidden="true" />
        )}
        <p className="mt-4 font-mono text-[32px] font-bold tracking-wider">{code}</p>
      </div>
    </Modal>
  );
};

export const inviteMessage = (company, code) =>
  `Join ${company || "our delivery company"} on RouteX: open the RouteX driver app and enter the invite code ${code}.`;

/** Share sheet where the browser has one, otherwise copy the message. */
export const shareInvite = async (company, code) => {
  const text = inviteMessage(company, code);
  if (navigator.share) {
    try {
      await navigator.share({ title: "RouteX invite", text });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return null;
    }
  }
  return (await copyText(text)) ? "copied" : null;
};

/**
 * "Your fleet invite code" — the company join code from GET /auth/me, with
 * POST /companies/me/code/regenerate behind "Make a new code".
 */
const InviteCodeCard = ({ joinCode, company, className = "" }) => {
  const { code, enabled, regenerate, busy, error } = joinCode;
  const qr = useQr(code && enabled ? code : null);
  const [flash, setFlash] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const note = (msg) => {
    setFlash(msg);
    setTimeout(() => setFlash(""), 1800);
  };

  return (
    <section className={`rounded-[20px] border border-line bg-gradient-to-b from-[#EEF9DA] to-white p-5 ${className}`}>
      <h2 className="text-lg font-semibold">Your fleet invite code</h2>
      <p className="mt-1 text-[13px] leading-snug text-gray">
        Send this to a driver. When they enter it in the RouteX driver app, they ask to join {company || "your company"}.
      </p>

      <div className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-dashed border-brand bg-white px-4 py-4">
        <div className="mr-auto min-w-0">
          <p className="text-[11px] text-gray">Code</p>
          <p className={`truncate font-mono text-[clamp(1.5rem,2.6vw,2.1rem)] font-bold tracking-wide ${enabled ? "text-black" : "text-gray line-through"}`}>{code || "—"}</p>
          {!enabled && <p className="text-[11px] text-alert">Turned off in Settings · Fleet and joining</p>}
        </div>
        {qr && (
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            aria-label="Enlarge QR code"
            title="Enlarge and download"
            className="group relative shrink-0 rounded-lg p-1 transition hover:bg-canvas"
          >
            <img src={qr} alt={`QR code for invite code ${code}`} width={72} height={72} className="[image-rendering:pixelated]" />
            <span className="absolute -bottom-1.5 -right-1.5 grid h-6 w-6 place-items-center rounded-full border border-line bg-white text-black shadow-sm group-hover:bg-brand">
              <Maximize2 size={12} aria-hidden="true" />
            </span>
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={!code || !enabled}
          onClick={async () => (await copyText(code)) && note("Code copied")}
          className="flex h-11 items-center justify-center gap-2 rounded-full bg-brand text-[13px] font-semibold text-black hover:bg-secondary disabled:opacity-50"
        >
          {flash === "Code copied" ? <Check size={15} /> : <Copy size={15} />} Copy code
        </button>
        <button
          type="button"
          disabled={!code || !enabled}
          onClick={async () => {
            const r = await shareInvite(company, code);
            if (r === "copied") note("Invite message copied");
          }}
          className="flex h-11 items-center justify-center gap-2 rounded-full bg-black text-[13px] font-semibold text-white hover:bg-deep disabled:opacity-50"
        >
          <Send size={15} /> Share invite
        </button>
      </div>

      <button type="button" disabled={busy} onClick={() => setConfirm(true)} className="mt-3 flex items-center gap-1.5 text-[12px] text-black/80 hover:underline disabled:opacity-50">
        <RefreshCw size={13} className={busy ? "animate-spin" : ""} /> <span className="font-semibold">{code ? "Make a new code" : "Create a code"}</span>
        {code && <span className="text-gray">· the old one stops working</span>}
      </button>
      <p role="status" aria-live="polite" className="min-h-4 pt-1 text-[11px] text-brand-ink">
        {flash}
      </p>
      {error && <p role="alert" className="text-[12px] text-alert">{error}</p>}

      <QrDialog open={qrOpen} onClose={() => setQrOpen(false)} code={code} company={company} />

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={code ? "Make a new invite code?" : "Create an invite code?"}
        cancelLabel="Cancel"
        confirmLabel={code ? "Make new code" : "Create code"}
        tone="primary"
        pending={busy}
        onConfirm={async () => {
          if (await regenerate()) {
            setConfirm(false);
            note("New code ready");
          }
        }}
      >
        <p>{code ? `${code} stops working right away. Drivers already in your fleet stay.` : "Drivers use it to ask to join your fleet."}</p>
      </ConfirmDialog>
    </section>
  );
};

export default InviteCodeCard;
