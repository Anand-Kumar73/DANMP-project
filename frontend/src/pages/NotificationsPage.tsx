import { useEffect, useState } from "react";
import api from "../services/api";
import { IconBell, IconCheck } from "../components/ui/Icons";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  route: string;
  is_read: boolean;
  created_at: string;
}

interface Prefs {
  booking_updates: boolean;
  payment_updates: boolean;
  new_messages: boolean;
  system_alerts: boolean;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [tab, setTab] = useState<"feed" | "settings">("feed");

  const reloadAll = async () => {
    const [n, p] = await Promise.all([
      api.get("/notifications"),
      api.get("/notifications/preferences"),
    ]);
    setNotifications(n.data.items);
    setUnread(n.data.unread_count);
    setPrefs(p.data);
  };

  useEffect(() => {
    let active = true;
    Promise.all([api.get("/notifications"), api.get("/notifications/preferences")]).then(([n, p]) => {
      if (!active) return;
      setNotifications(n.data.items);
      setUnread(n.data.unread_count);
      setPrefs(p.data);
    });
    return () => {
      active = false;
    };
  }, []);

  const markAllRead = async () => {
    await api.post("/notifications/read-all");
    reloadAll();
  };

  const updatePref = async (key: keyof Prefs, value: boolean) => {
    await api.patch("/notifications/preferences", { [key]: value });
    setPrefs((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const prefMeta: Record<keyof Prefs, { label: string; desc: string }> = {
    booking_updates: {
      label: "Booking Updates",
      desc: "Confirmations, session reminders, and cancellation updates",
    },
    payment_updates: {
      label: "Payment & Escrow Updates",
      desc: "Top-up receipts, escrow holds, and completed settlements",
    },
    new_messages: {
      label: "New Chat Messages",
      desc: "Push alerts when a conversation member sends an offline message",
    },
    system_alerts: {
      label: "System & Verification Alerts",
      desc: "KYC approval status and platform announcements",
    },
  };

  return (
    <div className="p-6 sm:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab("feed")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              tab === "feed" ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Notification Feed
            {unread > 0 && (
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  tab === "feed" ? "bg-white/20 text-white" : "bg-indigo-100 text-indigo-700"
                }`}
              >
                {unread}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === "settings" ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Push Preferences
          </button>
        </div>

        {unread > 0 && tab === "feed" && (
          <button
            type="button"
            onClick={markAllRead}
            className="text-xs font-semibold bg-white border border-slate-200 hover:border-indigo-300 text-indigo-600 px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 transition-colors"
          >
            <IconCheck className="w-3.5 h-3.5" />
            Mark all as read
          </button>
        )}
      </div>

      {/* Feed */}
      {tab === "feed" && (
        <div className="surface-card rounded-2xl divide-y divide-slate-100 overflow-hidden">
          {notifications.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <IconBell className="w-5 h-5 text-slate-400" />
              </div>
              <p className="font-display font-bold text-slate-700 text-sm">You are all caught up</p>
              <p className="text-xs text-slate-400 mt-1">New booking, payment, and chat alerts will appear here.</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`flex gap-4 p-5 transition-colors ${n.is_read ? "bg-white" : "bg-indigo-50/40"}`}
              >
                <div
                  className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                    n.is_read ? "bg-slate-200" : "bg-indigo-600"
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-slate-900">{n.title}</p>
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full shrink-0">
                      {n.type}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{n.body}</p>
                  <p className="text-[11px] text-slate-400 mt-1.5">{new Date(n.created_at).toLocaleString()}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Settings */}
      {tab === "settings" && prefs && (
        <div className="surface-card rounded-2xl p-6 divide-y divide-slate-100">
          <div className="pb-4">
            <h3 className="font-display font-bold text-slate-900">Push Notification Channels</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose which real-time events trigger browser push notifications via FCM.
            </p>
          </div>
          {(Object.keys(prefs) as (keyof Prefs)[]).map((key) => (
            <div key={key} className="flex items-center justify-between gap-4 py-4 last:pb-0">
              <div>
                <p className="text-sm font-semibold text-slate-900">{prefMeta[key].label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{prefMeta[key].desc}</p>
              </div>
              <button
                type="button"
                onClick={() => updatePref(key, !prefs[key])}
                className={`relative w-12 h-6.5 rounded-full transition-colors focus:outline-none shrink-0 ${
                  prefs[key] ? "bg-indigo-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5.5 h-5.5 bg-white rounded-full shadow-xs transition-transform ${
                    prefs[key] ? "translate-x-5.5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
