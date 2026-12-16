import { useEffect, useState, useCallback } from "react";
import api from "../services/api";

interface Category { id: string; name: string; active_items: number }
interface Item {
  id: string; title: string; description: string; unit_price: string;
  status: string; provider_name: string; category_name: string; duration_minutes: number;
}

export default function MarketplaceCatalogPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [selected, setSelected] = useState<Item | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    api.get("/catalog/categories").then((r) => setCategories(r.data));
  }, []);

  const fetchItems = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), page_size: "12" });
    if (debouncedQ) params.set("q", debouncedQ);
    if (catFilter) params.set("category_id", catFilter);
    api.get(`/catalog?${params}`)
      .then((r) => { setItems(r.data.items); setTotal(r.data.total); })
      .finally(() => setLoading(false));
  }, [page, debouncedQ, catFilter]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  return (
    <div className="p-8 space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">Service Catalog</h2>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          placeholder="Search services..."
          className="border border-gray-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
        />
        <select
          value={catFilter}
          onChange={(e) => { setCatFilter(e.target.value); setPage(1); }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name} ({c.active_items})</option>
          ))}
        </select>
        <span className="ml-auto text-sm text-gray-400">{total} results</span>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[...Array(6)].map((_, i) => <div key={i} className="bg-white rounded-xl h-44 shadow" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">No services found</p>
          <p className="text-sm mt-1">Try adjusting your filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => setSelected(item)}
              className="bg-white rounded-xl shadow p-5 cursor-pointer hover:shadow-md hover:border-blue-300 border border-transparent transition-all"
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-semibold text-gray-800 text-sm">{item.title}</h3>
                <span className="text-blue-600 font-bold text-sm whitespace-nowrap ml-2">
                  Rs. {item.unit_price}
                </span>
              </div>
              <p className="text-gray-500 text-xs mb-3 line-clamp-2">
                {item.description || "No description provided"}
              </p>
              <div className="flex gap-2 flex-wrap">
                {item.category_name && (
                  <span className="text-xs bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">
                    {item.category_name}
                  </span>
                )}
                {item.duration_minutes && (
                  <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                    {item.duration_minutes} min
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-3">by {item.provider_name}</p>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {total > 12 && (
        <div className="flex justify-center gap-2">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
            className="px-4 py-2 text-sm border rounded-lg disabled:opacity-40 hover:bg-gray-50">
            Prev
          </button>
          <span className="px-4 py-2 text-sm text-gray-600">Page {page}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={page * 12 >= total}
            className="px-4 py-2 text-sm border rounded-lg disabled:opacity-40 hover:bg-gray-50">
            Next
          </button>
        </div>
      )}

      {/* Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 bg-black/40 flex justify-end z-50"
          onClick={() => setSelected(null)}>
          <div className="bg-white w-full max-w-md h-full shadow-xl p-8 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setSelected(null)}
              className="text-gray-400 hover:text-gray-600 mb-6 text-lg font-medium">
              Close
            </button>
            <h2 className="text-xl font-bold text-gray-800 mb-2">{selected.title}</h2>
            <p className="text-3xl font-bold text-blue-600 mb-4">Rs. {selected.unit_price}</p>
            <p className="text-gray-600 text-sm mb-4">
              {selected.description || "No description provided"}
            </p>
            <div className="space-y-2 text-sm text-gray-500 border-t pt-4">
              <p><span className="font-medium text-gray-700">Provider:</span> {selected.provider_name}</p>
              <p><span className="font-medium text-gray-700">Category:</span> {selected.category_name || "—"}</p>
              {selected.duration_minutes && (
                <p><span className="font-medium text-gray-700">Duration:</span> {selected.duration_minutes} minutes</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
