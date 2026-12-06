import React from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { WA_STATE } from "../../services/whatsappService";

// Shown at the top of every store page while the WhatsApp link is down (or
// was never finished). Renders nothing while connected or when unknown.
const WhatsAppBanner = ({ state }) => {
  if (state !== WA_STATE.DISCONNECTED && state !== WA_STATE.NOT_CONFIGURED && state !== WA_STATE.CONNECTING) return null;
  const neverLinked = state === WA_STATE.NOT_CONFIGURED;
  const pending = state === WA_STATE.CONNECTING;

  return (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-alert/25 bg-alert-soft px-5 py-3.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-alert">
        <MessageCircle size={18} aria-hidden="true" />
      </span>
      <div className="mr-auto min-w-0">
        <p className="text-sm font-semibold text-black">
          {pending ? "WhatsApp setup isn't finished" : `WhatsApp ${neverLinked ? "isn't connected" : "disconnected"}`}
        </p>
        <p className="text-[13px] text-gray">
          New orders from WhatsApp chats can't reach RouteX until you {neverLinked || pending ? "link" : "re-link"} your number.
        </p>
      </div>
      <Link to="/whatsapp-setup" className="inline-flex h-10 items-center rounded-full bg-alert px-4 text-sm font-medium text-white hover:brightness-95">
        {pending ? "Finish setup" : neverLinked ? "Connect WhatsApp" : "Reconnect"}
      </Link>
    </div>
  );
};

export default WhatsAppBanner;
