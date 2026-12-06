import React, { useCallback, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button, Card, FormField, PageHeader, Segmented, fieldClass } from "../components/ui/kit";
import PhoneInput from "../components/ui/PhoneInput";
import PinMap, { DEFAULT_CENTER } from "../components/orders/PinMap";
import ProductPicker from "../components/orders/ProductPicker";
import { fullPhone } from "../components/auth/AuthKit";
import { useCreateOrder } from "../hooks/useOrders";
import { formatMoney } from "../utils/format";

const DRAFT_KEY = "routex-order-draft";

const EMPTY = {
  firstName: "",
  lastName: "",
  dial: "+966",
  phone: "",
  address: "",
  nationalAddress: "",
  pin: null,
  deliveryDay: "today",
  notes: "",
  payment: "cod",
  items: [],
};

const readDraft = () => {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
  } catch {
    return null;
  }
};

const validate = (f) => {
  const e = {};
  if (!f.firstName.trim()) e.firstName = "Required";
  if (!f.lastName.trim()) e.lastName = "Required";
  if (f.phone.replace(/\D/g, "").replace(/^0+/, "").length < 7) e.phone = "Enter a valid number";
  if (!f.address.trim()) e.address = "Enter the delivery address";
  if (!f.items.length) e.items = "Add at least one item.";
  return e;
};

const Stepper = ({ value, onChange, max }) => (
  <div className="flex h-8 items-center gap-2 rounded-full border border-line px-2 text-sm">
    <button type="button" aria-label="Decrease quantity" onClick={() => onChange(value - 1)} className="text-gray hover:text-black">
      <Minus size={13} />
    </button>
    <span className="w-4 text-center font-semibold tabular-nums">{value}</span>
    <button type="button" aria-label="Increase quantity" disabled={max !== null && value >= max} onClick={() => onChange(value + 1)} className="text-gray hover:text-black disabled:opacity-30">
      <Plus size={13} />
    </button>
  </div>
);

const NewOrder = () => {
  const navigate = useNavigate();
  const { profile } = useOutletContext();
  const [initialDraft] = useState(readDraft);
  const [form, setForm] = useState(() => (initialDraft ? { ...EMPTY, ...initialDraft } : EMPTY));
  const [restored, setRestored] = useState(Boolean(initialDraft));
  const [errors, setErrors] = useState({});
  const [picking, setPicking] = useState(false);
  const [savedNote, setSavedNote] = useState("");
  const { mutate, pending, error } = useCreateOrder();

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value?.target ? value.target.value : value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setSavedNote("");
  };
  const setPin = useCallback((pin) => setForm((f) => ({ ...f, pin })), []);

  // Frame the map on the store when its pickup point is known.
  const center = profile.coords || DEFAULT_CENTER;

  const total = form.items.reduce((sum, it) => sum + (it.price ?? 0) * it.quantity, 0);

  const addItem = (p) => {
    setSavedNote("");
    setForm((f) => {
      const existing = f.items.find((it) => it.productId === p.id);
      const items = existing
        ? f.items.map((it) => (it.productId === p.id ? { ...it, quantity: it.quantity + 1 } : it))
        : [...f.items, { productId: p.id, name: p.name, price: p.price, stock: p.stockQuantity, quantity: 1 }];
      return { ...f, items };
    });
  };

  const setQty = (productId, quantity) =>
    setForm((f) => ({
      ...f,
      items: quantity <= 0 ? f.items.filter((it) => it.productId !== productId) : f.items.map((it) => (it.productId === productId ? { ...it, quantity } : it)),
    }));

  const saveDraft = () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    setSavedNote("Draft saved on this device.");
  };

  const discardDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setForm(EMPTY);
    setRestored(false);
  };

  const send = async () => {
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    // With a pin the backend skips geocoding, so the national short address
    // can travel with the street address for the driver.
    const address = form.pin && form.nationalAddress.trim() ? `${form.address.trim()} (${form.nationalAddress.trim().toUpperCase()})` : form.address.trim();
    const res = await mutate({
      customerName: `${form.firstName.trim()} ${form.lastName.trim()}`,
      customerPhone: fullPhone(form.dial, form.phone),
      items: form.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
      address,
      latitude: form.pin?.lat,
      longitude: form.pin?.lng,
    });
    if (res.ok) {
      localStorage.removeItem(DRAFT_KEY);
      navigate(res.result?.id ? `/orders/${res.result.id}` : "/orders", { replace: true });
    }
  };

  return (
    <div>
      <PageHeader
        back="/orders"
        title="New order"
        subtitle="A driver picks it up from your shop once the order is assigned."
        actions={
          <Button variant="danger-outline" onClick={() => navigate("/orders")}>
            Cancel
          </Button>
        }
      />

      {restored && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-soft px-4 py-2.5 text-[13px]">
          We restored the draft you saved on this device.
          <button type="button" onClick={discardDraft} className="font-semibold text-brand-ink hover:underline">
            Start fresh
          </button>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-6">
          <h2 className="mb-3 text-[17px] font-semibold">Customer</h2>
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_1.3fr]">
            <FormField label="First name" error={errors.firstName}>
              <input className={fieldClass} value={form.firstName} onChange={set("firstName")} autoComplete="off" />
            </FormField>
            <FormField label="Last name" error={errors.lastName}>
              <input className={fieldClass} value={form.lastName} onChange={set("lastName")} autoComplete="off" />
            </FormField>
            <FormField label="Phone" error={errors.phone}>
              <PhoneInput dial={form.dial} onDialChange={set("dial")} value={form.phone} onChange={set("phone")} invalid={Boolean(errors.phone)} placeholder="55 214 8870" />
            </FormField>
          </div>

          <hr className="my-5 border-line" />

          <h2 className="mb-3 text-[17px] font-semibold">Delivery</h2>
          <div className="grid gap-4 sm:grid-cols-[1.7fr_1fr]">
            <FormField label="Address" error={errors.address}>
              <input className={fieldClass} value={form.address} onChange={set("address")} placeholder="Al Andalus, St 14, villa 3" />
            </FormField>
            <FormField label="National address" hint="(optional)">
              <input className={fieldClass} value={form.nationalAddress} onChange={set("nationalAddress")} placeholder="RJAA 4721" />
            </FormField>
          </div>
          <PinMap value={form.pin} onChange={setPin} center={center} className="mt-4 h-[200px]" />
          <p className="mt-2 text-xs text-gray">
            {form.pin
              ? "Pin looks right? Drag it if the door is somewhere else. Drivers use this pin, not the text."
              : "Tap the map to drop a pin on the door. Without a pin, RouteX finds the address for you."}
            {form.pin && (
              <button type="button" onClick={() => setPin(null)} className="ml-2 font-medium text-black underline">
                Remove pin
              </button>
            )}
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <FormField label="Delivery day">
              <Segmented
                label="Delivery day"
                value={form.deliveryDay}
                onChange={set("deliveryDay")}
                options={[
                  { value: "today", label: "Today" },
                  { value: "tomorrow", label: "Tomorrow" },
                ]}
              />
            </FormField>
            <FormField label="Notes for the driver">
              <input className={fieldClass} value={form.notes} onChange={set("notes")} placeholder="Call on arrival, gate 2" />
            </FormField>
          </div>
        </Card>

        <Card className="flex flex-col p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[17px] font-semibold">Items</h2>
            <Button size="sm" onClick={() => setPicking(true)}>
              <Plus size={15} /> Add item
            </Button>
          </div>
          {form.items.length === 0 ? (
            <button type="button" onClick={() => setPicking(true)} className={`rounded-xl border border-dashed px-4 py-6 text-center text-[13px] text-gray hover:bg-canvas ${errors.items ? "border-alert text-alert" : "border-line"}`}>
              {errors.items || "No items yet. Add what the customer ordered."}
            </button>
          ) : (
            <ul className="flex flex-col gap-2">
              {form.items.map((it) => (
                <li key={it.productId} className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{it.name}</p>
                    <p className="text-xs text-gray">Price each {formatMoney(it.price)}</p>
                  </div>
                  <Stepper value={it.quantity} onChange={(q) => setQty(it.productId, q)} max={it.stock ?? null} />
                  <span className="w-20 text-right text-sm font-semibold tabular-nums">{formatMoney((it.price ?? 0) * it.quantity, { decimals: true })}</span>
                  <button type="button" aria-label={`Remove ${it.name}`} onClick={() => setQty(it.productId, 0)} className="text-gray hover:text-alert">
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <hr className="my-5 border-line" />
          <h2 className="mb-3 text-[17px] font-semibold">Payment</h2>
          <Segmented
            label="Payment"
            value={form.payment}
            onChange={set("payment")}
            options={[
              { value: "cod", label: "Customer pays on delivery" },
              { value: "paid", label: "Already paid" },
            ]}
          />
          <div className="mt-3 rounded-xl bg-canvas p-4">
            <div className="flex justify-between text-xs text-gray">
              <span>Items</span>
              <span className="font-semibold text-black">{formatMoney(total, { decimals: true })}</span>
            </div>
            <div className="mt-1 flex justify-between text-sm font-semibold">
              <span>{form.payment === "cod" ? "Customer pays the driver" : "Nothing to collect"}</span>
              <span className="text-[17px]">{formatMoney(form.payment === "cod" ? total : 0, { decimals: true })}</span>
            </div>
          </div>

          <div className="mt-auto pt-6">
            {error && (
              <p role="alert" className="mb-3 rounded-xl bg-alert-soft px-3 py-2 text-sm text-alert">
                {error}
                {/* Without a pin the backend must find the address from text, and
                    detailed addresses (with the district) often fail there. */}
                {!form.pin && (
                  <span className="mt-1 block font-medium">
                    If RouteX couldn&apos;t find the address, drop a pin on the customer&apos;s door on the map and send again. The full address text is still kept for the driver.
                  </span>
                )}
              </p>
            )}
            {savedNote && <p role="status" className="mb-3 text-xs text-brand-ink">{savedNote}</p>}
            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="outline" onClick={saveDraft}>
                Save as draft
              </Button>
              <Button onClick={send} disabled={pending}>
                {pending ? "Sending…" : "Send order"}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <ProductPicker open={picking} onClose={() => setPicking(false)} onPick={addItem} selectedIds={form.items.map((it) => it.productId)} />
    </div>
  );
};

export default NewOrder;
