import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../app/AuthProvider";
import { IconCalendar } from "../components/ui/Icons";

interface Booking {
  id: string;
  user_id: string;
  provider_id: string;
  status: string;
  total_amount: string;
  slot_start: string;
  slot_end: string;
  item_title: string;
  provider_name: string;
  created_at: string;
}

const STATUS_COLOR: Record<string, string> = {
  REQUESTED: "bg-amber-50 text-amber-700 border-amber-200",
  CONFIRMED: "bg-sky-50 text-sky-700 border-sky-200",
  IN_PROGRESS: "bg-indigo-50 text-indigo-700 border-indigo-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
  DISPUTED: "bg-orange-50 text-orange-700 border-orange-200",
};

const FILTER_STATUSES = ["", "REQUESTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];

export default function BookingCheckoutPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");

  const fetchBookings = useCallback(() => {
    let active = true;
    const params = new URLSearchParams({ page: "1", page_size: "20" });
    if (statusFilter) params.set("status", statusFilter);
    api
      .get(`/bookings/me?${params}`)
      .then((r) => {
        if (active) {
          setBookings(r.data.items);
          setTotal(r.data.total);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  useEffect(() => fetchBookings(), [fetchBookings]);

  const updateStatus = async (id: string, action: "confirm" | "start" | "complete" | "cancel") => {
    setError("");
    try {
      const method = action === "cancel" ? "post" : "patch";
      await api[method](`/bookings/${id}/${action}`);
      setLoading(true);
      fetchBookings();
    } catch (err: any) {
      setError(err?.response?.data?.detail || `Failed to ${action} booking`);
    }
  };

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="surface-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-950">Booking &amp; Escrow Queue</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {total} booking(s) matching current filter
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_STATUSES.map((s) => (
            <button
              key={s || "ALL"}
              type="button"
              onClick={() => {
                setLoading(true);
                setStatusFilter(s);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === s
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {s || "All"}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl h-28 border border-slate-200" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="surface-card rounded-2xl text-center py-16 px-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <IconCalendar className="w-6 h-6" />
          </div>
          <p className="font-display text-base font-bold text-slate-700">No bookings found</p>
          <p className="text-xs text-slate-400 mt-1">Visit the Service Catalog to schedule a new mentorship slot.</p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {bookings.map((b) => (
            <div key={b.id} className="surface-card rounded-2xl p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {b.item_title || "Mentorship Session"}
                    </h3>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        STATUS_COLOR[b.status] || "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Provider: <span className="font-semibold text-slate-800">{b.provider_name}</span>
                  </p>
                  <p className="text-xs text-slate-400">
                    {new Date(b.slot_start).toLocaleString()} &rarr; {new Date(b.slot_end).toLocaleString()}
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="font-mono-num text-xl font-extrabold text-indigo-600">Rs. {b.total_amount}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Booked {new Date(b.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-100">
                {b.status === "REQUESTED" && (
                  <>
                    {user?.id === b.provider_id && (
                      <button
                        type="button"
                        onClick={() => updateStatus(b.id, "confirm")}
                        className="text-xs font-semibold px-3.5 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                      >
                        Confirm Booking
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateStatus(b.id, "cancel")}
                      className="text-xs font-semibold px-3.5 py-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors"
                    >
                      Cancel &amp; Refund
                    </button>
                  </>
                )}
                {b.status === "CONFIRMED" && (
                  <>
                    {user?.id === b.provider_id && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateStatus(b.id, "start")}
                          className="text-xs font-semibold px-3.5 py-1.5 bg-sky-50 text-sky-700 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors"
                        >
                          Start Session
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(b.id, "complete")}
                          className="text-xs font-semibold px-3.5 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                        >
                          Mark Complete &amp; Settle
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => updateStatus(b.id, "cancel")}
                      className="text-xs font-semibold px-3.5 py-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors"
                    >
                      Cancel &amp; Refund
                    </button>
                  </>
                )}
                {b.status === "IN_PROGRESS" && user?.id === b.provider_id && (
                  <button
                    type="button"
                    onClick={() => updateStatus(b.id, "complete")}
                    className="text-xs font-semibold px-3.5 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                  >
                    Mark Complete &amp; Settle
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
