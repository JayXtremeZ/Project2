import { useEffect, useState, useCallback } from "react";
import { api, formatApiError } from "@/lib/api";
import { toast } from "sonner";

export default function useResource(path) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/${path}`);
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail) || "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = async (payload) => {
    try {
      const { data } = await api.post(`/${path}`, payload);
      setItems((p) => [...p, data]);
      toast.success("Created");
      return data;
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail) || "Create failed");
    }
  };
  const update = async (id, payload) => {
    try {
      const { data } = await api.put(`/${path}/${id}`, payload);
      setItems((p) => p.map((x) => (x.id === id ? data : x)));
      toast.success("Updated");
      return data;
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail) || "Update failed");
    }
  };
  const remove = async (id) => {
    try {
      await api.delete(`/${path}/${id}`);
      setItems((p) => p.filter((x) => x.id !== id));
      toast.success("Deleted");
    } catch (e) {
      toast.error(formatApiError(e.response?.data?.detail) || "Delete failed");
    }
  };

  return { items, loading, refresh, create, update, remove };
}
