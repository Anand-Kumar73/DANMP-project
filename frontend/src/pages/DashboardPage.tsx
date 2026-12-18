import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  IconArrowRight,
  IconBell,
  IconCalendar,
  IconChat,
  IconCheck,
  IconGrid,
  IconWallet,
} from "../components/ui/Icons";

interface DashboardData {
  user_name: string;
  role: string;
  bookings: { total: number; confirmed: number; completed: number; cancelled: number };
  wallet: { available_balance: number; escrow_balance: number; currency: string } | null;
  total_catalog_items: number | null;
  unread_notifications: number;
}

const PIE_COLORS = ["#4F46E5", "#10B981"];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get("/dashboard/me")
      .then((r) => {
        if (active) setData(r.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6 animate-pulse">
        <div className="h-32 rounded-2xl bg-slate-200" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl h-28 border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="surface-card rounded-2xl p-6 text-rose-600 text-sm font-medium">
          Failed to load dashboard metrics. Please refresh the page.
        </div>
      </div>
    );
  }

  const bookingChartData = [
    { name: "Total", value: data.bookings.total },
    { name: "Confirmed", value: data.bookings.confirmed },
    { name: "Completed", value: data.bookings.completed },
    { name: "Cancelled", value: data.bookings.cancelled },
  ];

  const walletChartData = data.wallet
    ? [
        { name: "Available", value: parseFloat(String(data.wallet.available_balance)) },
        { name: "Escrow", value: parseFloat(String(data.wallet.escrow_balance)) },
      ]
    : [];

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-7">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1220] via-[#131F38] to-indigo-950 text-white p-6 sm:p-8 shadow-lg">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-indigo-300 bg-indigo-500/15 border border-indigo-400/25 px-3 py-1 rounded-full">
              {data.role.replace("_", " ")} Workspace
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
              Welcome back, {data.user_name}
            </h1>
            <p className="text-sm text-slate-300 max-w-xl">
              Track your mentorship sessions, monitor wallet escrow balances, and collaborate in real time.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/catalog")}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors inline-flex items-center gap-1.5"
            >
              <IconGrid className="w-4 h-4" />
              Browse Catalog
            </button>
            <button
              type="button"
              onClick={() => navigate("/wallet")}
              className="bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors inline-flex items-center gap-1.5"
            >
              <IconWallet className="w-4 h-4" />
              Manage Wallet
            </button>
            <button
              type="button"
              onClick={() => navigate("/chat")}
              className="bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors inline-flex items-center gap-1.5"
            >
              <IconChat className="w-4 h-4" />
              Open Chat
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Bookings"
          value={data.bookings.total}
          sub={`${data.bookings.confirmed} currently confirmed`}
          icon={IconCalendar}
          tone="indigo"
        />
        <KpiCard
          label="Completed Sessions"
          value={data.bookings.completed}
          sub={`${data.bookings.cancelled} cancelled`}
          icon={IconCheck}
          tone="emerald"
        />
        <KpiCard
          label="Unread Alerts"
          value={data.unread_notifications}
          sub="In-app & push feed"
          icon={IconBell}
          tone="amber"
          onClick={() => navigate("/notifications")}
        />
        {data.wallet ? (
          <KpiCard
            label={`Wallet (${data.wallet.currency})`}
            value={`Rs. ${parseFloat(String(data.wallet.available_balance)).toFixed(2)}`}
            sub={`Escrow: Rs. ${parseFloat(String(data.wallet.escrow_balance)).toFixed(2)}`}
            icon={IconWallet}
            tone="sky"
            onClick={() => navigate("/wallet")}
          />
        ) : (
          data.total_catalog_items !== null && (
            <KpiCard
              label="My Catalog Listings"
              value={data.total_catalog_items}
              sub="Published services"
              icon={IconGrid}
              tone="sky"
            />
          )
        )}
      </div>

      {data.wallet && data.total_catalog_items !== null && (
        <div className="surface-card rounded-2xl px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <IconGrid className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Provider Portfolio</p>
              <p className="text-sm font-bold text-slate-900">
                You have <span className="font-mono-num text-indigo-600">{data.total_catalog_items}</span> catalog listing(s)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate("/catalog")}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
          >
            View Catalog
            <IconArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">Booking Lifecycle Breakdown</h3>
              <p className="text-xs text-slate-500 mt-0.5">Summary of bookings scoped to your account</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={bookingChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }}
              />
              <Bar dataKey="value" fill="#4F46E5" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {walletChartData.length > 0 && (
          <div className="surface-card rounded-2xl p-6">
            <div className="mb-5">
              <h3 className="font-display text-base font-bold text-slate-900">Wallet vs. Escrow Allocation</h3>
              <p className="text-xs text-slate-500 mt-0.5">Real-time split between available funds and active holds</p>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={walletChartData}
                  dataKey="value"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={4}
                >
                  {walletChartData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip
                  contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }}
                  formatter={(v: any) => `Rs. ${parseFloat(v).toFixed(2)}`}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
  onClick,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "indigo" | "emerald" | "amber" | "sky";
  onClick?: () => void;
}) {
  const styles = {
    indigo: "bg-indigo-50 text-indigo-600 border-indigo-100",
    emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
    amber: "bg-amber-50 text-amber-600 border-amber-100",
    sky: "bg-sky-50 text-sky-600 border-sky-100",
  }[tone];

  return (
    <div
      onClick={onClick}
      className={`surface-card rounded-2xl p-5 ${onClick ? "surface-card-hover cursor-pointer" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="font-display font-mono-num text-2xl font-extrabold text-slate-950 mt-1.5">{value}</p>
        </div>
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${styles}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      <p className="text-xs text-slate-400 mt-3">{sub}</p>
    </div>
  );
}
