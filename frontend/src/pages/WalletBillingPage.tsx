import { useEffect, useState } from "react";
import api from "../services/api";
import { IconShieldCheck, IconWallet } from "../components/ui/Icons";

interface Wallet {
  available_balance: number;
  escrow_balance: number;
  currency: string;
}

interface LedgerEntry {
  id: string;
  entry_type: string;
  amount: string;
  description: string;
  created_at: string;
  booking_id: string | null;
}

const ENTRY_SIGN: Record<string, boolean> = {
  TOPUP: true,
  RELEASE: true,
  REFUND: true,
  HOLD: false,
  PAYOUT: false,
};

const QUICK_AMOUNTS = ["500", "1000", "2500", "5000"];

export default function WalletBillingPage() {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [topupAmount, setTopupAmount] = useState("");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadData = async () => {
    const [w, t] = await Promise.all([api.get("/wallet/me"), api.get("/wallet/transactions")]);
    setWallet(w.data);
    setEntries(t.data.items);
    setTotal(t.data.total);
  };

  useEffect(() => {
    let active = true;
    Promise.all([api.get("/wallet/me"), api.get("/wallet/transactions")]).then(([w, t]) => {
      if (!active) return;
      setWallet(w.data);
      setEntries(t.data.items);
      setTotal(t.data.total);
    });
    return () => {
      active = false;
    };
  }, []);

  const notify = (type: "success" | "error", text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleTopup = async () => {
    if (!topupAmount) return;
    try {
      await api.post("/wallet/topup", { amount: topupAmount });
      notify("success", `Rs. ${topupAmount} added to your available balance.`);
      setTopupAmount("");
      loadData();
    } catch (e: any) {
      notify("error", e?.response?.data?.detail || "Top-up failed");
    }
  };

  const handlePayout = async () => {
    if (!payoutAmount) return;
    try {
      await api.post("/wallet/payout", { amount: payoutAmount });
      notify("success", `Payout of Rs. ${payoutAmount} processed.`);
      setPayoutAmount("");
      loadData();
    } catch (e: any) {
      notify("error", e?.response?.data?.detail || "Payout failed");
    }
  };

  const avail = wallet ? parseFloat(String(wallet.available_balance)) : 0;
  const escrow = wallet ? parseFloat(String(wallet.escrow_balance)) : 0;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {msg && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold border ${
            msg.type === "success"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Balance Cards */}
      {wallet && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-gradient-to-br from-[#0B1220] to-indigo-950 text-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">Available Balance</p>
              <IconWallet className="w-5 h-5 text-indigo-300" />
            </div>
            <p className="font-display font-mono-num text-3xl font-extrabold mt-3">
              Rs. {avail.toFixed(2)}
            </p>
            <p className="text-xs text-slate-400 mt-2">Ready for bookings or payout · {wallet.currency}</p>
          </div>

          <div className="surface-card rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Held in Escrow</p>
              <IconShieldCheck className="w-5 h-5 text-amber-500" />
            </div>
            <p className="font-display font-mono-num text-3xl font-extrabold text-slate-950 mt-3">
              Rs. {escrow.toFixed(2)}
            </p>
            <p className="text-xs text-slate-500 mt-2">Released automatically upon session completion</p>
          </div>

          <div className="surface-card rounded-2xl p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Account Value</p>
            <p className="font-display font-mono-num text-3xl font-extrabold text-indigo-600 mt-3">
              Rs. {(avail + escrow).toFixed(2)}
            </p>
            <p className="text-xs text-slate-500 mt-2">Non-negative CHECK-enforced ledger</p>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="surface-card rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="font-display font-bold text-slate-900">Top Up Wallet</h3>
            <p className="text-xs text-slate-500 mt-0.5">Add funds before booking mentorship sessions</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setTopupAmount(amt)}
                className="text-xs font-semibold px-3 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 transition-colors"
              >
                + Rs. {amt}
              </button>
            ))}
          </div>
          <div className="flex gap-2.5">
            <input
              type="number"
              value={topupAmount}
              onChange={(e) => setTopupAmount(e.target.value)}
              placeholder="Enter amount (INR)"
              className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={handleTopup}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
            >
              Add Funds
            </button>
          </div>
        </div>

        <div className="surface-card rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="font-display font-bold text-slate-900">Request Payout</h3>
            <p className="text-xs text-slate-500 mt-0.5">Withdraw settled earnings from available balance</p>
          </div>
          <div className="flex gap-2.5 pt-7">
            <input
              type="number"
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              placeholder="Enter withdrawal amount"
              className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={handlePayout}
              className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
            >
              Withdraw
            </button>
          </div>
        </div>
      </div>

      {/* Ledger */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-display font-bold text-slate-900">Immutable Ledger History</h3>
          <span className="text-xs font-semibold text-slate-400">{total} entries</span>
        </div>

        {entries.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-sm">No ledger entries recorded yet</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {entries.map((e) => {
              const positive = ENTRY_SIGN[e.entry_type];
              return (
                <div key={e.id} className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-slate-50/70 transition-colors">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          positive ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600"
                        }`}
                      >
                        {e.entry_type}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(e.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-700 mt-1">{e.description || "—"}</p>
                  </div>
                  <p className={`font-mono-num text-base font-bold shrink-0 ${positive ? "text-emerald-600" : "text-rose-600"}`}>
                    {positive ? "+" : "-"}Rs. {parseFloat(e.amount).toFixed(2)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
