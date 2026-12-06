import api from "../api/axios";
import { fetchAllPages, unwrap } from "../api/envelope";

// Postman "4. Products (SMALL_BUSINESS)". The store is taken from the JWT —
// sending a different companyId returns 403 — so list/create/update send none.
//   POST   /products                        { name, sku, price, stockQuantity, isActive }
//   GET    /products?page&limit&search
//   GET    /products/:storeId/:productId
//   PATCH  /products/stock                  { productId, name?, sku?, price?, stockQuantity?, isActive? }
//   POST   /products/adjust-stock           { productId, quantityDelta, type: RESTOCK | ADJUSTMENT }
//   DELETE /products/:storeId/:productId

const num = (v) => (v === null || v === undefined || v === "" || isNaN(v) ? null : Number(v));

export const normalizeProduct = (p) => ({
  id: p?.id ?? p?._id ?? null,
  name: p?.name?.trim?.() || p?.name || "Untitled product",
  sku: p?.sku || null,
  price: num(p?.price),
  stockQuantity: num(p?.stockQuantity ?? p?.stock ?? p?.quantity),
  isActive: p?.isActive ?? p?.active ?? true,
  raw: p,
});

export const fetchAllProducts = async ({ search, signal } = {}) => {
  const result = await fetchAllPages("/products", search ? { search } : {}, { signal });
  return { ...result, items: result.items.map(normalizeProduct) };
};

export const getProduct = async (storeId, productId) => {
  const { data } = await api.get(`/products/${storeId}/${productId}`);
  return normalizeProduct(unwrap(data));
};

export const createProduct = async ({ name, sku, price, stockQuantity, isActive = true }) => {
  const { data } = await api.post("/products", { name, sku, price: Number(price), stockQuantity: Number(stockQuantity), isActive });
  return normalizeProduct(unwrap(data));
};

export const updateProduct = async ({ productId, ...changes }) => {
  const { data } = await api.patch("/products/stock", { productId, ...changes });
  return unwrap(data);
};

export const adjustStock = async ({ productId, quantityDelta, type = "ADJUSTMENT" }) => {
  const { data } = await api.post("/products/adjust-stock", { productId, quantityDelta: Number(quantityDelta), type });
  return unwrap(data);
};

export const deleteProduct = async (storeId, productId) => {
  const { data } = await api.delete(`/products/${storeId}/${productId}`);
  return unwrap(data);
};
