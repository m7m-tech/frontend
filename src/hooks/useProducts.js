import { useMemo } from "react";
import { useAuth } from "../context/AuthContext";
import useResource from "./useResource";
import useMutation from "./useMutation";
import { adjustStock, createProduct, fetchAllProducts, updateProduct } from "../services/productService";

const key = (user) => `products:${user?.id || user?.email || "me"}`;

export function useProducts({ enabled = true } = {}) {
  const { user } = useAuth();
  const resource = useResource(enabled ? key(user) : null, () => fetchAllProducts(), { staleTime: 2 * 60000 });
  const products = useMemo(
    () => [...(resource.data?.items || [])].sort((a, b) => a.name.localeCompare(b.name)),
    [resource.data]
  );
  return { ...resource, products };
}

export function useCreateProduct() {
  const { user } = useAuth();
  return useMutation(createProduct, { invalidates: [key(user)] });
}

export function useUpdateProduct() {
  const { user } = useAuth();
  return useMutation(updateProduct, { invalidates: [key(user)] });
}

export function useAdjustStock() {
  const { user } = useAuth();
  return useMutation(adjustStock, { invalidates: [key(user)] });
}
