import React from "react";
import { useNavigate } from "react-router-dom";
import { Package } from "lucide-react";
import { StatusPill } from "../ui/kit";
import { deliveryNote } from "../../utils/orderStatus";
import { formatCreated, formatMoney } from "../../utils/format";

const sourceLabel = (s) => (s === "WHATSAPP" ? "WhatsApp" : null);
const paymentLabel = (p) => {
  if (!p) return null;
  const v = String(p).toUpperCase();
  if (v.includes("CASH") || v.includes("COD") || v.includes("ON_DELIVERY")) return "Cash";
  if (v.includes("PAID") || v.includes("PREPAID") || v.includes("CARD")) return "Paid";
  return p;
};

export const ALL_COLUMNS = [
  { key: "order", label: "Order", required: true },
  { key: "address", label: "Delivery address" },
  { key: "created", label: "Created" },
  { key: "total", label: "Total" },
  { key: "status", label: "Status" },
  { key: "delivery", label: "Delivery" },
];

const OrderCell = ({ order, detail }) => (
  <div className="flex min-w-0 items-center gap-3">
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-line bg-white">
      <Package size={17} strokeWidth={1.6} aria-hidden="true" />
    </span>
    <div className="min-w-0 leading-tight">
      <p className="truncate text-sm font-semibold text-black">{order.reference}</p>
      <p className="truncate text-xs text-gray">{detail || "—"}</p>
    </div>
  </div>
);

const cell = {
  order: (o, compact) => (
    <OrderCell
      order={o}
      detail={[o.customerName, compact ? o.region : null, sourceLabel(o.source)].filter(Boolean).join(" · ")}
    />
  ),
  address: (o) => <span className="line-clamp-2 text-[13px] text-black">{o.address || "—"}</span>,
  created: (o) => <span className="whitespace-nowrap text-[13px] text-gray">{formatCreated(o.createdAt)}</span>,
  total: (o, compact) =>
    compact ? (
      <span className="whitespace-nowrap text-[13px] font-semibold">{formatMoney(o.total)}</span>
    ) : (
      <div className="leading-tight">
        <p className="whitespace-nowrap text-[13px] font-semibold">{formatMoney(o.total)}</p>
        {paymentLabel(o.payment) && <p className="text-xs text-gray">{paymentLabel(o.payment)}</p>}
      </div>
    ),
  status: (o) => <StatusPill status={o.status} />,
  delivery: (o) => {
    const note = deliveryNote(o);
    return <span className={`whitespace-nowrap text-[13px] ${note.alert ? "font-medium text-alert" : "text-black"}`}>{note.text}</span>;
  },
};

/**
 * Orders as rows. `columns` is the ordered list of keys to show; `compact`
 * is the Home preview (customer · area · source under the reference).
 */
const OrderTable = ({ orders, columns = ALL_COLUMNS.map((c) => c.key), compact = false, headers = true, linkable = true }) => {
  const navigate = useNavigate();
  const open = (o) => linkable && navigate(`/orders/${o.id}`);
  const defs = columns.map((k) => ALL_COLUMNS.find((c) => c.key === k)).filter(Boolean);
  const alignRight = (k) => compact && k === "total";

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left">
        {headers && (
          <thead>
            <tr className="bg-canvas/70">
              {defs.map((c) => (
                <th key={c.key} scope="col" className={`px-4 py-2.5 text-xs font-normal text-gray first:pl-5 last:pr-5 ${alignRight(c.key) ? "text-right" : ""}`}>
                  {c.key === "delivery" ? "Delivery" : c.label}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {orders.map((o) => (
            <tr
              key={o.id}
              tabIndex={linkable ? 0 : undefined}
              onClick={() => open(o)}
              onKeyDown={(e) => linkable && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open(o))}
              className={`border-t border-line transition ${linkable ? "cursor-pointer hover:bg-canvas/50 focus-visible:bg-canvas focus-visible:outline-none" : ""}`}
            >
              {defs.map((c) => (
                <td key={c.key} className={`px-4 py-3 align-middle first:pl-5 last:pr-5 ${alignRight(c.key) ? "text-right" : ""} ${c.key === "order" ? "max-w-[260px]" : ""}`}>
                  {cell[c.key](o, compact)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default OrderTable;

export const ordersToCsv = (orders) => {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = ["Order", "Customer", "Phone", "Address", "Area", "Created", "Total", "Status", "Delivery"];
  const rows = orders.map((o) => [o.reference, o.customerName, o.customerPhone, o.address, o.region, o.createdAt, o.total, o.status, deliveryNote(o).text]);
  return [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
};
