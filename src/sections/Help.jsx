import React, { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button, Card, PageHeader, SearchPill } from "../components/ui/kit";

// Help content is static product guidance.
export const HELP_TOPICS = [
  {
    key: "start",
    letter: "G",
    title: "Getting started",
    summary: "Set up your business and send your first order",
    articles: [
      ["How long does approval take?", "RouteX checks your registration details after you sign up. You'll see the result on the review screen, and you can use the app as soon as you're approved."],
      ["Set your pickup address", "Open Settings → Pickup address and drop a pin on your shop's door. Drivers are matched to this pin, so set it before you assign your first order."],
      ["Send your first order", "Go to Orders → Create order, add the customer, the address and the items, then send it. You can follow it from the order page."],
    ],
  },
  {
    key: "orders",
    letter: "C",
    title: "Creating orders",
    summary: "Create orders by hand or from a file",
    articles: [
      ["Add items to an order", "Use Add item to pick one of your products. If the product isn't listed yet, choose New to add it — it's saved to your products for next time."],
      ["Why drop a pin?", "Drivers follow the pin, not the text. Without a pin, RouteX finds the location from the address you typed."],
      ["Save an order for later", "Save as draft keeps the order on this device. It's restored the next time you open Create order."],
    ],
  },
  {
    key: "whatsapp",
    letter: "W",
    title: "WhatsApp orders",
    summary: "How orders arrive automatically from WhatsApp",
    articles: [
      ["Connect your WhatsApp", "Scan the QR code from WhatsApp → Linked devices. RouteX then reads new chats on that number and turns orders into RouteX orders."],
      ["WhatsApp shows disconnected", "Your phone may have logged RouteX out. Use Reconnect in the sidebar or the banner and scan the new code."],
      ["An order needs a detail", "When a WhatsApp chat is missing something (like the address), the order is marked Needs a look. Open it, add the detail and save."],
    ],
  },
  {
    key: "partner",
    letter: "Y",
    title: "Your delivery company",
    summary: "Link a company and manage your partner",
    articles: [
      ["Who delivers my orders?", "From an order page, use Find a driver to see the drivers closest to your shop and assign one. The driver accepts the order in the RouteX app."],
      ["Change delivery company", "Contact support and we'll help you move your orders to another company."],
    ],
  },
  {
    key: "tracking",
    letter: "T",
    title: "Tracking & delivery",
    summary: "Follow orders and handle failed deliveries",
    articles: [
      ["Follow an order", "Every order page shows where the order is: created, assigned, on the way and delivered, with the times we have."],
      ["Proof of delivery", "When the driver marks an order delivered, the photo they took at the door appears on the order page."],
      ["Cancel an order", "You can cancel while an order is waiting or assigned. After pickup, contact your delivery company."],
    ],
  },
  {
    key: "account",
    letter: "A",
    title: "Account & team",
    summary: "Profile, plan, team members and security",
    articles: [
      ["Change your password", "Settings → Password and security. You'll need your current password."],
      ["Forgot your password", "On the log-in screen choose Forget Password? and follow the code we email you."],
      ["Change registration details", "Registration details were checked when you were approved. Contact support to change them."],
    ],
  },
];

const Help = () => {
  const [query, setQuery] = useState("");
  const [openTopic, setOpenTopic] = useState(null);
  const q = query.trim().toLowerCase();

  const results = useMemo(
    () =>
      q
        ? HELP_TOPICS.flatMap((t) => t.articles.filter(([title, body]) => `${title} ${body}`.toLowerCase().includes(q)).map((a) => ({ topic: t.title, a })))
        : [],
    [q]
  );

  const topic = HELP_TOPICS.find((t) => t.key === openTopic);

  return (
    <div>
      <PageHeader title="Help" subtitle="Guides and support for your RouteX account." />
      <SearchPill value={query} onChange={setQuery} placeholder="Search help articles" className="h-12 w-full" />

      {q ? (
        <Card className="mt-5 p-5">
          <h2 className="mb-3 text-[15px] font-semibold">{results.length ? `${results.length} result${results.length === 1 ? "" : "s"}` : "No articles match your search"}</h2>
          <ul className="divide-y divide-line">
            {results.map(({ topic: t, a: [title, body] }) => (
              <li key={title} className="py-3">
                <p className="text-xs text-gray">{t}</p>
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-1 text-[13px] text-black/80">{body}</p>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <>
          <h2 className="mb-3 mt-6 text-[15px] font-semibold">Browse topics</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {HELP_TOPICS.map((t) => (
              <button
                key={t.key}
                type="button"
                aria-expanded={openTopic === t.key}
                onClick={() => setOpenTopic(openTopic === t.key ? null : t.key)}
                className={`rounded-2xl border bg-white p-4 text-left transition hover:border-brand/60 ${openTopic === t.key ? "border-brand" : "border-line"}`}
              >
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-sm font-semibold text-brand">{t.letter}</span>
                <span className="mt-3 block text-[15px] font-semibold">{t.title}</span>
                <span className="block text-xs text-gray">{t.summary}</span>
              </button>
            ))}
          </div>
          {topic && (
            <Card className="mt-4 p-5">
              <h2 className="mb-2 text-[15px] font-semibold">{topic.title}</h2>
              {topic.articles.map(([title, body]) => (
                <details key={title} className="group border-t border-line py-3 first-of-type:border-t-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
                    {title}
                    <ChevronDown size={16} className="shrink-0 transition group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-[13px] text-black/80">{body}</p>
                </details>
              ))}
            </Card>
          )}
        </>
      )}

      <Card className="mt-5 flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="text-[17px] font-semibold">Still need help?</h2>
          <p className="text-[13px] text-gray">Our team usually replies within a couple of hours.</p>
        </div>
        <Button to="/help/contact">Contact support</Button>
      </Card>
    </div>
  );
};

export default Help;
