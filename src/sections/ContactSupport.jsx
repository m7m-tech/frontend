import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button, Card, FormField, PageHeader, fieldClass } from "../components/ui/kit";
import { displayName } from "../services/companyService";

// Support channels. The API has no support-ticket endpoint, so "Send
// message" opens the user's email app with the message filled in.
const env = import.meta.env;
export const SUPPORT = {
  email: env.VITE_SUPPORT_EMAIL || "support@routex.sa",
  phone: env.VITE_SUPPORT_PHONE || "+966 12 610 4400",
  whatsapp: env.VITE_SUPPORT_WHATSAPP || "966126104400",
  hours: env.VITE_SUPPORT_HOURS || "09:00 – 21:00",
};

const TOPICS = ["An order", "A delivery problem", "WhatsApp orders", "My delivery company", "Plan and billing", "My account", "Something else"];

const ContactSupport = () => {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ topic: params.get("topic") || "", order: params.get("order") || "", message: "" });
  const [errors, setErrors] = useState({});
  const [copied, setCopied] = useState(false);
  const [sent, setSent] = useState(false);

  const send = (e) => {
    e.preventDefault();
    const found = {};
    if (!form.topic) found.topic = "Choose a topic.";
    if (form.message.trim().length < 10) found.message = "Tell us a little more (at least 10 characters).";
    setErrors(found);
    if (Object.keys(found).length) return;
    const subject = `[RouteX] ${form.topic}${form.order ? ` · ${form.order}` : ""}`;
    const body = `${form.message.trim()}\n\n— ${displayName(user)} (${user?.email || ""})${form.order ? `\nOrder: ${form.order}` : ""}`;
    window.location.href = `mailto:${SUPPORT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  return (
    <div>
      <PageHeader back="/help" title="Contact support" subtitle="Send us a message, or reach the team directly." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-6">
          <h2 className="mb-4 text-[15px] font-semibold">Send a message</h2>
          <form onSubmit={send} noValidate className="flex flex-col gap-4">
            <FormField label="What do you need help with?" error={errors.topic}>
              <select className={`${fieldClass} ${form.topic ? "" : "text-gray/80"}`} value={form.topic} onChange={set("topic")}>
                <option value="">Choose a topic</option>
                {TOPICS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Order number" hint="(optional)">
              <input className={fieldClass} value={form.order} onChange={set("order")} placeholder="#RX-10486" />
            </FormField>
            <FormField label="Message" error={errors.message}>
              <textarea rows={5} className={`${fieldClass} h-auto py-3`} value={form.message} onChange={set("message")} placeholder="Tell us what's happening …" />
            </FormField>
            {sent && <p role="status" className="text-[13px] text-brand-ink">Your email app opened with the message ready to send. If it didn't, email us at {SUPPORT.email}.</p>}
            <Button type="submit" className="self-start">
              Send message
            </Button>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="mb-2 text-[15px] font-semibold">Other ways to reach us</h2>
          <div className="divide-y divide-line">
            <div className="py-3">
              <p className="text-sm font-semibold">WhatsApp</p>
              <p className="text-xs text-gray">Chat with RouteX support</p>
              <a href={`https://wa.me/${SUPPORT.whatsapp}`} target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-brand hover:text-brand-ink">
                Open chat
              </a>
            </div>
            <div className="py-3">
              <p className="text-sm font-semibold">Email</p>
              <p className="text-xs text-gray">{SUPPORT.email}</p>
              <button type="button" onClick={copy} className="text-[13px] font-semibold text-brand hover:text-brand-ink">
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="py-3">
              <p className="text-sm font-semibold">Call</p>
              <a href={`tel:${SUPPORT.phone.replace(/\s/g, "")}`} dir="ltr" className="block text-xs text-gray hover:underline">
                {SUPPORT.phone}
              </a>
              <p className="text-[13px] font-semibold">{SUPPORT.hours}</p>
            </div>
          </div>
          <p className="mt-2 flex items-start gap-2 text-xs text-gray">
            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden="true" />
            The team usually replies within a couple of hours, 7 days a week.
          </p>
        </Card>
      </div>
    </div>
  );
};

export default ContactSupport;
