import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { IconCalendar, IconSearch, IconX } from "../components/ui/Icons";

interface Category {
  id: string;
  name: string;
  active_items: number;
}

interface Item {
  id: string;
  provider_id: string;
  title: string;
  description: string;
  unit_price: string;
  status: string;
  provider_name: string;
  category_name: string;
  duration_minutes: number;
}

function defaultSlotRange() {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const toLocalInput = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  return { start: toLocalInput(start), end: toLocalInput(end) };
}

export default function MarketplaceCatalogPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [selected, setSelected] = useState<Item | null>(null);

  const initialRange = defaultSlotRange();
  const [slotStart, setSlotStart] = useState(initialRange.start);
  const [slotEnd, setSlotEnd] = useState(initialRange.end);
  const [notes, setNotes] = useState("");
  const [bookingState, setBookingState] = useState<{
    submitting: boolean;
    error: string;
    success: string;
  }>({ submitting: false, error: "", success: "" });

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let active = true;
    api.get("/catalog/categories").then((r) => {
      if (active) setCategories(r.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const fetchItems = useCallback(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), page_size: "12" });
    if (debouncedQ) params.set("q", debouncedQ);
    if (catFilter) params.set("category_id", catFilter);
    api
      .get(`/catalog?${params}`)
      .then((r) => {
        if (active) {
          setItems(r.data.items);
          setTotal(r.data.total);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, debouncedQ, catFilter]);

  useEffect(() => fetchItems(), [fetchItems]);

  const openDrawer = (item: Item) => {
    const range = defaultSlotRange();
    setSlotStart(range.start);
    setSlotEnd(range.end);
    setNotes("");
    setBookingState({ submitting: false, error: "", success: "" });
    setSelected(item);
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBookingState({ submitting: true, error: "", success: "" });
    try {
      await api.post("/bookings", {
        catalog_item_id: selected.id,
        slot_start: new Date(slotStart).toISOString(),
        slot_end: new Date(slotEnd).toISOString(),
        notes: notes || undefined,
        idempotency_key: `book-${selected.id}-${Date.now()}`,
      });
      setBookingState({
        submitting: false,
        error: "",
        success: "Booking created & funds held in escrow! Redirecting to Bookings...",
      });
      setTimeout(() => {
        setSelected(null);
        navigate("/bookings");
      }, 1100);
    } catch (err: any) {
      setBookingState({
        submitting: false,
        error: err?.response?.data?.detail || "Unable to complete booking",
        success: "",
      });
    }
  };

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header & Search */}
      <div className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-950">Mentorship &amp; Alumni Services</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any listing to inspect details and reserve an escrow-protected session slot.
            </p>
          </div>
          <div className="relative w-full md:w-80">
            <IconSearch className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => {
                setLoading(true);
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search mentorship, reviews, prep..."
              className="w-full border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setCatFilter("");
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              catFilter === ""
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setLoading(true);
                setCatFilter(c.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                catFilter === c.id
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {c.name} <span className="opacity-70 ml-1">({c.active_items})</span>
            </button>
          ))}
          <span className="ml-auto text-xs font-semibold text-slate-400">{total} listings</span>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl h-48 border border-slate-200" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="surface-card rounded-2xl text-center py-16 px-4">
          <p className="font-display text-lg font-bold text-slate-700">No matching services found</p>
          <p className="text-sm text-slate-400 mt-1">Try clearing your search query or switching categories.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => openDrawer(item)}
              className="surface-card surface-card-hover rounded-2xl p-5 cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100 px-2.5 py-0.5 rounded-full">
                    {item.category_name || "Mentorship"}
                  </span>
                  <span className="font-mono-num text-sm font-extrabold text-slate-950 whitespace-nowrap">
                    Rs. {item.unit_price}
                  </span>
                </div>
                <h3 className="font-display font-bold text-slate-900 text-base leading-snug mb-2">
                  {item.title}
                </h3>
                <p className="text-slate-500 text-xs leading-relaxed line-clamp-2">
                  {item.description || "1-on-1 verified alumni guidance and structured feedback."}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {item.provider_name?.[0]?.toUpperCase() || "M"}
                  </div>
                  <span className="text-xs font-medium text-slate-600 truncate">
                    {item.provider_name || "Alumni Mentor"}
                  </span>
                </div>
                {item.duration_minutes && (
                  <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md shrink-0">
                    {item.duration_minutes} min
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {total > 12 && (
        <div className="flex justify-center items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.max(1, p - 1));
            }}
            disabled={page === 1}
            className="px-4 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl disabled:opacity-40 hover:bg-slate-50"
          >
            Previous
          </button>
          <span className="text-xs font-semibold text-slate-600">Page {page}</span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setPage((p) => p + 1);
            }}
            disabled={page * 12 >= total}
            className="px-4 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl disabled:opacity-40 hover:bg-slate-50"
          >
            Next
          </button>
        </div>
      )}

      {/* Detail & Booking Drawer */}
      {selected && (
        <div
          className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs flex justify-end z-50"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white w-full max-w-md h-full shadow-2xl p-6 sm:p-8 overflow-y-auto flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                  {selected.category_name || "Service Details"}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <IconX className="w-5 h-5" />
                </button>
              </div>

              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-950">{selected.title}</h2>
                <p className="font-mono-num text-3xl font-extrabold text-indigo-600 mt-2">
                  Rs. {selected.unit_price}
                </p>
              </div>

              <p className="text-slate-600 text-sm leading-relaxed">
                {selected.description || "No description provided"}
              </p>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-600">
                <p>
                  <span className="font-semibold text-slate-800">Provider:</span> {selected.provider_name}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Category:</span> {selected.category_name || "—"}
                </p>
                {selected.duration_minutes && (
                  <p>
                    <span className="font-semibold text-slate-800">Duration:</span> {selected.duration_minutes} minutes
                  </p>
                )}
              </div>

              {/* Escrow Booking Checkout Form */}
              <form onSubmit={handleBook} className="pt-4 border-t border-slate-200 space-y-3.5">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <IconCalendar className="w-4 h-4 text-indigo-600" />
                  Book This Session (Escrow Protected)
                </div>

                {bookingState.error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    {bookingState.error}
                  </div>
                )}
                {bookingState.success && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                    {bookingState.success}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Slot Start</label>
                  <input
                    type="datetime-local"
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    required
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Slot End</label>
                  <input
                    type="datetime-local"
                    value={slotEnd}
                    onChange={(e) => setSlotEnd(e.target.value)}
                    required
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Session Notes (optional)</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Share your target role, resume focus, or questions..."
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={bookingState.submitting}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl text-sm shadow-sm transition-colors disabled:opacity-50"
                >
                  {bookingState.submitting ? "Holding Escrow & Booking..." : `Confirm & Hold Rs. ${selected.unit_price}`}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
