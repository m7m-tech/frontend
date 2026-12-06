import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import Modal from "../ui/Modal";
import { Button, FormField, SearchPill, fieldClass } from "../ui/kit";
import { useCreateProduct, useProducts } from "../../hooks/useProducts";
import { formatMoney } from "../../utils/format";
import { SkeletonBlock } from "../skeletons/primitives";
import { ErrorState } from "../ui/States";

const emptyProduct = { name: "", sku: "", price: "", stockQuantity: "" };

/** "Add item": pick one of the store's products, or create a new one (POST /products). */
const ProductPicker = ({ open, onClose, onPick, selectedIds = [] }) => {
  const { products, isLoading, error, refetch } = useProducts({ enabled: open });
  const create = useCreateProduct();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyProduct);
  const [errors, setErrors] = useState({});

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => p.isActive && (!q || p.name.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q)));
  }, [products, query]);

  const close = () => {
    setCreating(false);
    setForm(emptyProduct);
    setErrors({});
    create.resetError();
    onClose();
  };

  const submitNew = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = "Enter a product name.";
    if (!form.sku.trim()) found.sku = "Enter a SKU.";
    if (!(Number(form.price) >= 0) || form.price === "") found.price = "Enter a price.";
    if (!(Number(form.stockQuantity) >= 0) || form.stockQuantity === "") found.stockQuantity = "Enter the stock.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const res = await create.mutate({ name: form.name.trim(), sku: form.sku.trim(), price: Number(form.price), stockQuantity: Number(form.stockQuantity) });
    if (res.ok) {
      onPick(res.result);
      close();
    }
  };

  return (
    <Modal open={open} onClose={close} title={creating ? "New product" : "Add item"} description={creating ? "It's saved to your products and added to this order." : "Choose one of your products."}>
      {creating ? (
        <form onSubmit={submitNew} noValidate className="flex flex-col gap-3">
          {create.error && <p role="alert" className="rounded-xl bg-alert-soft px-3 py-2 text-sm text-alert">{create.error}</p>}
          <FormField label="Name" error={errors.name}>
            <input className={fieldClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Sukkari dates 1kg" />
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="SKU" error={errors.sku}>
              <input className={fieldClass} value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="DATES-1KG" />
            </FormField>
            <FormField label="Price" error={errors.price}>
              <input className={fieldClass} type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </FormField>
            <FormField label="In stock" error={errors.stockQuantity}>
              <input className={fieldClass} type="number" min="0" step="1" value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })} />
            </FormField>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreating(false)}>
              Back
            </Button>
            <Button type="submit" disabled={create.pending}>
              {create.pending ? "Saving…" : "Save and add"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <SearchPill value={query} onChange={setQuery} placeholder="Search products" className="flex-1" />
            <Button variant="outline" onClick={() => setCreating(true)}>
              <Plus size={16} /> New
            </Button>
          </div>
          {isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <SkeletonBlock key={i} className="h-14" />
              ))}
            </div>
          ) : error && !products.length ? (
            <ErrorState title="Unable to load your products." message={error.message} onRetry={refetch} className="py-6!" />
          ) : visible.length === 0 ? (
            <div className="rounded-xl bg-canvas px-4 py-6 text-center text-[13px] text-gray">
              {products.length ? "No product matches your search." : "You haven't added any products yet."}
              <div className="mt-3">
                <Button size="sm" onClick={() => setCreating(true)}>
                  <Plus size={15} /> Add a product
                </Button>
              </div>
            </div>
          ) : (
            <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {visible.map((p) => {
                const inOrder = selectedIds.includes(p.id);
                const out = p.stockQuantity !== null && p.stockQuantity <= 0;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      disabled={out}
                      onClick={() => {
                        onPick(p);
                        close();
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block text-xs text-gray">
                          {p.stockQuantity === null ? "Stock not set" : out ? "Out of stock" : `${p.stockQuantity} in stock`}
                          {inOrder ? " · already in this order" : ""}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold">{formatMoney(p.price, { decimals: true })}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
};

export default ProductPicker;
