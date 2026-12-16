import { useEffect, useState } from "react";
import api from "../services/api";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";

interface DashboardData {
  user_name: string;
  role: string;
  bookings: { total: number; confirmed: number; completed: number; cancelled: number };
  wallet: { available_balance: number; escrow_balance: number; currency: string } | null;
  total_catalog_items: number | null;
  unread_notifications: number;
}

const COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444"];

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/dashboard/me").then((r) => setData(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-8 grid grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-gray-200 rounded-xl h-24" />
        ))}
      </div>
    );
  }

  if (!data) {
    return <div className="p-8 text-red-500">Failed to load dashboard</div>;
  }

  const bookingChartData = [
    { name: "Total",     value: data.bookings.total },
    { name: "Confirmed", value: data.bookings.confirmed },
    { name: "Completed", value: data.bookings.completed },
    { name: "Cancelled", value: data.bookings.cancelled },
  ];

  const walletChartData = data.wallet
    ? [
        { name: "Available", value: parseFloat(String(data.wallet.available_balance)) },
        { name: "Escrow",    value: parseFloat(String(data.wallet.escrow_balance)) },
      ]
    : [];

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Welcome back, {data.user_name}</h2>
        <p className="text-gray-500 text-sm mt-1">
          Role: <span className="font-medium text-blue-600">{data.role}</span>
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Bookings"       value={data.bookings.total}      color="blue"   />
        <KpiCard label="Completed"            value={data.bookings.completed}  color="green"  />
        <KpiCard label="Unread Alerts"        value={data.unread_notifications} color="yellow" />
        {data.wallet && (
          <KpiCard
            label={`Balance (${data.wallet.currency})`}
            value={`Rs. ${parseFloat(String(data.wallet.available_balance)).toFixed(2)}`}
            color="purple"
          />
        )}
        {data.total_catalog_items !== null && (
          <KpiCard label="My Listings" value={data.total_catalog_items} color="indigo" />
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Booking Bar Chart */}
        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-base font-semibold text-gray-700 mb-4">Booking Breakdown</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={bookingChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Wallet Pie Chart */}
        {walletChartData.length > 0 && (
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-base font-semibold text-gray-700 mb-4">Wallet Distribution</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={walletChartData} dataKey="value" cx="50%" cy="50%" outerRadius={80} label>
                  {walletChartData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip formatter={(v: any) => `Rs. ${parseFloat(v).toFixed(2)}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({ label, value, color }: { label: string; value: any; color: string }) {
  const colors: Record<string, string> = {
    blue:   "bg-blue-50 text-blue-700 border-blue-100",
    green:  "bg-green-50 text-green-700 border-green-100",
    yellow: "bg-yellow-50 text-yellow-700 border-yellow-100",
    purple: "bg-purple-50 text-purple-700 border-purple-100",
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-100",
  };
  return (
    <div className={`rounded-xl border p-5 ${colors[color]}`}>
      <p className="text-xs font-medium opacity-70">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}
