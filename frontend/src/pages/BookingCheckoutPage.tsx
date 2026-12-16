import { useEffect, useState } from "react";
import api from "../services/api";

interface Booking {
  id: string; status: string; total_amount: string;
  slot_start: string; slot_end: string; item_title: string;
  provider_name: string; created_at: string;
}

const STATUS_COLOR: Record<string, string> = {
  REQUESTED:   "bg-yellow-100 text-yellow-700",
  CONFIRMED:   "bg-blue-100 text-blue-700",
  IN_PROGRESS: "bg-indigo-100 text-indigo-700",
  COMPLETED:   "bg-green-100 text-green-700",
  CANCELLED:   "bg-red-100 text-red-700",
  DISPUTED:    "bg-orange-100 text-orange-700",
};

export default function BookingCheckoutPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");

  const fetchBookings = () => {
    setLoading(true);
    const params = new URLSearchParams({ page: "1", page_size: "20" });
    if (statusFilter) params.set("status", statusFilter);
    api.get(`/bookings/me?${params}`)
      .then((r) => { setBookings(r.data.items); setTotal(r.data.total); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchBookings(); }, [statusFilter]);

  const updateStatus = async (id: string, action: "confirm" | "complete" | "cancel") => {
    const method = action === "cancel" ? "post" : "patch";
    await api[method](`/bookings/${id}/${action}`);
    fetchBookings();
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">My Bookings</h2>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          {Object.keys(STATUS_COLOR).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <p className="text-sm text-gray-500">{total} booking(s) found</p>

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[...Array(4)].map((_, i) => <div key={i} className="bg-white rounded-xl h-24 shadow" />)}
        </div>
      ) : bookings.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl shadow">
          <p className="text-gray-400 font-medium">No bookings found</p>
          <p className="text-gray-400 text-sm mt-1">Your bookings will appear here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b.id} className="bg-white rounded-xl shadow p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-semibold text-gray-800">{b.item_title || "Booking"}</h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[b.status]}`}>
                      {b.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">Provider: {b.provider_name}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(b.slot_start).toLocaleString()} to {new Date(b.slot_end).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-blue-600">Rs. {b.total_amount}</p>
                  <p className="text-xs text-gray-400">{new Date(b.created_at).toLocaleDateString()}</p>
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                {b.status === "REQUESTED" && (
                  <button onClick={() => updateStatus(b.id, "cancel")}
                    className="text-xs px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors">
                    Cancel
                  </button>
                )}
                {b.status === "CONFIRMED" && (
                  <>
                    <button onClick={() => updateStatus(b.id, "complete")}
                      className="text-xs px-3 py-1.5 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-colors">
                      Mark Complete
                    </button>
                    <button onClick={() => updateStatus(b.id, "cancel")}
                      className="text-xs px-3 py-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors">
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
