import { useEffect, useState } from "react";
import api from "../services/api";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface BookingRow {
  booking_id: string;
  item_title: string;
  status: string;
  total_amount: number;
  slot_start: string;
  created_at: string;
}

interface RevenueRow {
  period: string;
  total_revenue: number;
  total_bookings: number;
  avg_booking_value: number;
}

const STATUS_COLOR: Record<string, string> = {
  REQUESTED: "bg-amber-50 text-amber-700 border-amber-200",
  CONFIRMED: "bg-sky-50 text-sky-700 border-sky-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
  IN_PROGRESS: "bg-indigo-50 text-indigo-700 border-indigo-200",
  DISPUTED: "bg-orange-50 text-orange-700 border-orange-200",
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

  useEffect(() => {
    let active = true;
    const p = new URLSearchParams({ status });
    if (dateFrom) p.set("date_from", dateFrom);
    if (dateTo) p.set("date_to", dateTo);
    api.get(`/reports/bookings?${p}`).then((r) => {
      if (!active) return;
      setBookings(r.data.items);
      setBTotal(r.data.total);
    });
    return () => {
      active = false;
    };
  }, [status, dateFrom, dateTo]);

  useEffect(() => {
    let active = true;
    if (tab === "revenue") {
      api
        .get("/reports/revenue")
        .then((r) => {
          if (active) {
            setAccessErr("");
            setRevenue(r.data);
          }
        })
        .catch((e: any) => {
          if (active) {
            setAccessErr(e?.response?.data?.detail || "Access denied — Moderator or Admin role required");
          }
        });
    } else if (tab === "sla") {
      api
        .get("/reports/sla-audit")
        .then((r) => {
          if (active) {
            setAccessErr("");
            setSla(r.data);
          }
        })
        .catch((e: any) => {
          if (active) {
            setAccessErr(e?.response?.data?.detail || "Access denied — Moderator or Admin role required");
          }
        });
    }
    return () => {
      active = false;
    };
  }, [tab]);

  const exportCsv = () => {
    const p = new URLSearchParams({ status });
    if (dateFrom) p.set("date_from", dateFrom);
    if (dateTo) p.set("date_to", dateTo);
    const base = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
    const a = document.createElement("a");
    a.href = `${base}/reports/bookings/export-csv?${p}`;
    a.download = "bookings_report.csv";
    a.click();
  };

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
        {(["bookings", "revenue", "sla"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setAccessErr("");
              setTab(t);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === t ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t === "sla" ? "SLA Audit" : t === "revenue" ? "Monthly Revenue" : "Bookings Report"}
          </button>
        ))}
      </div>

      {/* Bookings Report */}
      {tab === "bookings" && (
        <div className="space-y-4">
          <div className="surface-card rounded-2xl p-5 flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {["ALL", "CONFIRMED", "COMPLETED", "CANCELLED", "DISPUTED"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="border border-slate-300 rounded-xl px-3 py-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
            >
              Stream CSV Export
            </button>
            <span className="ml-auto text-xs font-semibold text-slate-400 self-center">{bTotal} records</span>
          </div>

          <div className="surface-card rounded-2xl overflow-hidden">
            {bookings.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">No bookings found</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      {["Service Item", "Status", "Amount", "Slot Date", "Created"].map((h) => (
                        <th key={h} className="text-left px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings.map((b) => (
                      <tr key={b.booking_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">{b.item_title}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold border ${
                              STATUS_COLOR[b.status] || "bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-mono-num text-indigo-600 font-bold">
                          Rs. {b.total_amount}
                        </td>
                        <td className="px-5 py-3.5 text-slate-500 text-xs">
                          {new Date(b.slot_start).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3.5 text-slate-400 text-xs">
                          {new Date(b.created_at).toLocaleDateString()}
                        </td>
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
            <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-2xl text-xs font-semibold">
              {accessErr}
            </div>
          ) : revenue.length === 0 ? (
            <div className="surface-card rounded-2xl text-center py-12 text-slate-400 text-sm">
              No completed revenue records yet
            </div>
          ) : (
            <div className="space-y-5">
              <div className="surface-card rounded-2xl p-6">
                <h3 className="font-display font-bold text-slate-900 mb-4">Monthly Settled Revenue</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={revenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }}
                      formatter={(v: any) => `Rs. ${parseFloat(v).toFixed(2)}`}
                    />
                    <Bar dataKey="total_revenue" fill="#4F46E5" radius={[8, 8, 0, 0]} name="Revenue" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {revenue.map((r) => (
                  <div key={r.period} className="surface-card rounded-2xl p-5">
                    <p className="text-xs font-semibold text-slate-500">{r.period}</p>
                    <p className="font-display font-mono-num text-2xl font-extrabold text-indigo-600 mt-1">
                      Rs. {r.total_revenue.toFixed(2)}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">{r.total_bookings} completed bookings</p>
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
            <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-2xl text-xs font-semibold">
              {accessErr}
            </div>
          ) : sla.length === 0 ? (
            <div className="surface-card rounded-2xl text-center py-12 text-slate-400 text-sm">No SLA data</div>
          ) : (
            <div className="surface-card rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-100">
                    <tr>
                      {["Booking ID", "Status", "Amount", "Created", "Settled"].map((h) => (
                        <th key={h} className="text-left px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sla.map((r) => (
                      <tr key={r.booking_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 text-xs text-slate-500 font-mono-num">
                          {r.booking_id.slice(0, 8)}...
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="text-[11px] font-bold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                            {r.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-mono-num font-bold text-indigo-600">
                          Rs. {r.total_amount}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-400">
                          {new Date(r.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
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
