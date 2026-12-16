import { useEffect, useState } from "react";
import api from "../services/api";

interface Wallet { available_balance: number; escrow_balance: number; currency: string }
interface LedgerEntry {
  id: string; entry_type: string; amount: string;
  description: string; created_at: string; booking_id: string | null;
}

const ENTRY_SIGN: Record<string, boolean> = {
  TOPUP: true, RELEASE: true, REFUND: true, HOLD: false, PAYOUT: false,
};

export default function WalletBillingPage() {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [topupAmount, setTopupAmount] = useState("");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [msg, setMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchData = async () => {
    const [w, t] = await Promise.all([api.get("/wallet/me"), api.get("/wallet/transactions")]);
    setWallet(w.data);
    setEntries(t.data.items);
    setTotal(t.data.total);
  };

  useEffect(() => { fetchData(); }, []);

  const notify = (type: "success" | "error", text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleTopup = async () => {
    if (!topupAmount) return;
    try {
      await api.post("/wallet/topup", { amount: topupAmount });
      notify("success", `Rs. ${topupAmount} added successfully!`);
      setTopupAmount("");
      fetchData();
    } catch (e: any) {
      notify("error", e?.response?.data?.detail || "Top-up failed");
    }
  };

  const handlePayout = async () => {
    if (!payoutAmount) return;
    try {
      await api.post("/wallet/payout", { amount: payoutAmount });
      notify("success", `Payout of Rs. ${payoutAmount} requested!`);
      setPayoutAmount("");
      fetchData();
    } catch (e: any) {
      notify("error", e?.response?.data?.detail || "Payout failed");
    }
  };

  return (
    <div className="p-8 space-y-6">
      <h2 className="text-2xl font-bold text-gray-800">Wallet & Billing</h2>

      {msg && (
        <div className={`p-3 rounded-lg text-sm font-medium ${
          msg.type === "success" ? "bg-green-50 text-green-700 border border-green-200"
                                 : "bg-red-50 text-red-700 border border-red-200"
        }`}>
          {msg.text}
        </div>
      )}

      {/* Balance Cards */}
      {wallet && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl shadow p-6 border-l-4 border-green-500">
            <p className="text-xs text-gray-500 mb-1">Available Balance</p>
            <p className="text-3xl font-bold text-green-600">
              Rs. {parseFloat(String(wallet.available_balance)).toFixed(2)}
            </p>
            <p className="text-xs text-gray-400 mt-1">{wallet.currency}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-6 border-l-4 border-yellow-400">
            <p className="text-xs text-gray-500 mb-1">Held in Escrow</p>
            <p className="text-3xl font-bold text-yellow-500">
              Rs. {parseFloat(String(wallet.escrow_balance)).toFixed(2)}
            </p>
          </div>
          <div className="bg-white rounded-xl shadow p-6 border-l-4 border-blue-500">
            <p className="text-xs text-gray-500 mb-1">Total</p>
            <p className="text-3xl font-bold text-blue-600">
              Rs. {(parseFloat(String(wallet.available_balance)) + parseFloat(String(wallet.escrow_balance))).toFixed(2)}
            </p>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl shadow p-6 space-y-3">
          <h3 className="font-semibold text-gray-700">Top Up Wallet</h3>
          <div className="flex gap-2">
            <input
              type="number" value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)}
              placeholder="Enter amount"
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button onClick={handleTopup}
              className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              Add
            </button>
          </div>
        </div>
        <div className="bg-white rounded-xl shadow p-6 space-y-3">
          <h3 className="font-semibold text-gray-700">Request Payout</h3>
          <div className="flex gap-2">
            <input
              type="number" value={payoutAmount} onChange={(e) => setPayoutAmount(e.target.value)}
              placeholder="Enter amount"
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button onClick={handlePayout}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              Withdraw
            </button>
          </div>
        </div>
      </div>

      {/* Ledger */}
      <div className="bg-white rounded-xl shadow">
        <div className="p-5 border-b border-gray-100">
          <h3 className="font-semibold text-gray-700">Transaction History ({total})</h3>
        </div>
        {entries.length === 0 ? (
          <div className="text-center py-10 text-gray-400 text-sm">No transactions yet</div>
        ) : (
          <div className="divide-y divide-gray-50">
            {entries.map((e) => (
              <div key={e.id} className="flex items-center justify-between px-5 py-4">
                <div>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    ENTRY_SIGN[e.entry_type]
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-600"
                  }`}>
                    {e.entry_type}
                  </span>
                  <p className="text-sm text-gray-600 mt-1">{e.description || "—"}</p>
                  <p className="text-xs text-gray-400">{new Date(e.created_at).toLocaleString()}</p>
                </div>
                <p className={`text-base font-bold ${ENTRY_SIGN[e.entry_type] ? "text-green-600" : "text-red-500"}`}>
                  {ENTRY_SIGN[e.entry_type] ? "+" : "-"}Rs. {parseFloat(e.amount).toFixed(2)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
