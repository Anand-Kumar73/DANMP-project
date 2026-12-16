import { useEffect, useState } from "react";
import api from "../services/api";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

interface BookingRow {
  booking_id: string; item_title: string; status: string;
  total_amount: number; slot_start: string; created_at: string;
}
interface RevenueRow {
  period: string; total_revenue: number; total_bookings: number; avg_booking_value: number;
}

const STATUS_COLOR: Record<string, string> = {
  REQUESTED:   "bg-yellow-100 text-yellow-700",
  CONFIRMED:   "bg-blue-100 text-blue-700",
  COMPLETED:   "bg-green-100 text-green-700",
  CANCELLED:   "bg-red-100 text-red-700",
  IN_PROGRESS: "bg-indigo-100 text-indigo-700",
  DISPUTED:    "bg-orange-100 text-orange-700",
};

export default function ReportsPage() {
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [revenue, setRevenue] = useState<RevenueRow[]>([]);
  const [sla, setSla] = useState<any[]>([]);
  const [accessErr, setAccessErr] = useState("");
  const [bTotal, setBTotal] = useState(0);
  const [status, setStatus] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [tab, setTab] = useState<"bookings" | "revenue" | "sla">("bookings");

  const fetchBookings = async () => {
    const p = new URLSearchParams({ status });
    if (dateFrom) p.set("date_from", dateFrom);
    if (dateTo)   p.set("date_to", dateTo);
    const r = await api.get(`/reports/bookings?${p}`);
    setBookings(r.data.items);
    setBTotal(r.data.total);
  };

  const fetchRevenue = async () => {
    setAccessErr("");
    try {
      const r = await api.get("/reports/revenue");
      setRevenue(r.data);
    } catch (e: any) {
      setAccessErr(e?.response?.data?.detail || "Access denied — Moderator or Admin role required");
    }
  };

  const fetchSla = async () => {
    setAccessErr("");
    try {
      const r = await api.get("/reports/sla-audit");
      setSla(r.data);
    } catch (e: any) {
      setAccessErr(e?.response?.data?.detail || "Access denied — Moderator or Admin role required");
    }
  };

  useEffect(() => { fetchBookings(); }, [status, dateFrom, dateTo]);

  useEffect(() => {
    if (tab === "revenue") fetchRevenue();
    if (tab === "sla")     fetchSla();
    setAccessErr("");
  }, [tab]);

  const exportCsv = () => {
    const p = new URLSearchParams({ status });
    if (dateFrom) p.set("date_from", dateFrom);
    if (dateTo)   p.set("date_to", dateTo);
    const base = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
    const a = document.createElement("a");
    a.href = `${base}/reports/bookings/export-csv?${p}`;
    a.download = "bookings_report.csv";
    a.click();
  };

  return (
    <div className="p-8 space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">Reports & Analytics</h2>

      {/* Tabs */}
      <div className="flex gap-2">
        {(["bookings", "revenue", "sla"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t ? "bg-blue-600 text-white" : "bg-white text-gray-600 border hover:bg-gray-50"
            }`}>
            {t === "sla" ? "SLA Audit" : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Bookings Report */}
      {tab === "bookings" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {["ALL","CONFIRMED","COMPLETED","CANCELLED","DISPUTED"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">From</label>
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">To</label>
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <button onClick={exportCsv}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              Export CSV
            </button>
            <span className="text-sm text-gray-400 self-center">{bTotal} records</span>
          </div>

          <div className="bg-white rounded-xl shadow overflow-hidden">
            {bookings.length === 0 ? (
              <div className="text-center py-12 text-gray-400 text-sm">No bookings found</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      {["Item", "Status", "Amount", "Slot Date", "Created"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {bookings.map((b) => (
                      <tr key={b.booking_id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-800">{b.item_title}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[b.status] || "bg-gray-100 text-gray-600"}`}>
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-blue-600 font-semibold">Rs. {b.total_amount}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{new Date(b.slot_start).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-gray-400 text-xs">{new Date(b.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Revenue */}
      {tab === "revenue" && (
        <div>
          {accessErr ? (
            <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm">
              {accessErr}
            </div>
          ) : revenue.length === 0 ? (
            <div className="text-center py-12 text-gray-400 text-sm">No revenue data yet</div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow p-6">
                <h3 className="font-semibold text-gray-700 mb-4">Monthly Revenue</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={revenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v: any) => `Rs. ${parseFloat(v).toFixed(2)}`} />
                    <Bar dataKey="total_revenue" fill="#3b82f6" radius={[4,4,0,0]} name="Revenue" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {revenue.map((r) => (
                  <div key={r.period} className="bg-white rounded-xl shadow p-4">
                    <p className="text-xs text-gray-500">{r.period}</p>
                    <p className="text-xl font-bold text-blue-600">Rs. {r.total_revenue.toFixed(2)}</p>
                    <p className="text-xs text-gray-400 mt-1">{r.total_bookings} bookings</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SLA Audit */}
      {tab === "sla" && (
        <div>
          {accessErr ? (
            <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm">
              {accessErr}
            </div>
          ) : sla.length === 0 ? (
            <div className="text-center py-12 text-gray-400 text-sm">No SLA data</div>
          ) : (
            <div className="bg-white rounded-xl shadow overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      {["Booking ID", "Status", "Amount", "Created", "Settled"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {sla.map((r) => (
                      <tr key={r.booking_id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-xs text-gray-500 font-mono">{r.booking_id.slice(0,8)}...</td>
                        <td className="px-4 py-3">
                          <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{r.status}</span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-blue-600">Rs. {r.total_amount}</td>
                        <td className="px-4 py-3 text-xs text-gray-400">{new Date(r.created_at).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-xs text-gray-400">
                          {r.settled_at ? new Date(r.settled_at).toLocaleDateString() : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
