import { useEffect, useState } from "react";
import api from "../services/api";

interface Notification {
  id: string; type: string; title: string; body: string;
  route: string; is_read: boolean; created_at: string;
}
interface Prefs {
  booking_updates: boolean; payment_updates: boolean;
  new_messages: boolean; system_alerts: boolean;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [tab, setTab] = useState<"feed" | "settings">("feed");

  const fetchAll = async () => {
    const [n, p] = await Promise.all([
      api.get("/notifications"),
      api.get("/notifications/preferences"),
    ]);
    setNotifications(n.data.items);
    setUnread(n.data.unread_count);
    setPrefs(p.data);
  };

  useEffect(() => { fetchAll(); }, []);

  const markAllRead = async () => {
    await api.post("/notifications/read-all");
    fetchAll();
  };

  const updatePref = async (key: keyof Prefs, value: boolean) => {
    await api.patch("/notifications/preferences", { [key]: value });
    setPrefs((prev) => prev ? { ...prev, [key]: value } : prev);
  };

  const prefLabels: Record<keyof Prefs, string> = {
    booking_updates: "Booking Updates",
    payment_updates: "Payment Updates",
    new_messages:    "New Messages",
    system_alerts:   "System Alerts",
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold text-gray-800">Notifications</h2>
          {unread > 0 && (
            <span className="bg-blue-600 text-white text-xs rounded-full px-2.5 py-0.5 font-medium">
              {unread} unread
            </span>
          )}
        </div>
        {unread > 0 && tab === "feed" && (
          <button onClick={markAllRead}
            className="text-sm text-blue-600 hover:text-blue-800 font-medium">
            Mark all as read
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {(["feed", "settings"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t ? "bg-blue-600 text-white" : "bg-white text-gray-600 border hover:bg-gray-50"
            }`}>
            {t === "feed" ? "Notification Feed" : "Push Settings"}
          </button>
        ))}
      </div>

      {/* Feed */}
      {tab === "feed" && (
        <div className="bg-white rounded-xl shadow divide-y divide-gray-50">
          {notifications.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-gray-400 text-xl">!</span>
              </div>
              <p className="text-sm">No notifications yet</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className={`flex gap-4 p-4 ${n.is_read ? "" : "bg-blue-50/40"}`}>
                <div className="w-2 h-2 rounded-full mt-2 shrink-0"
                  style={{ backgroundColor: n.is_read ? "transparent" : "#3b82f6" }} />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-gray-800">{n.title}</p>
                    <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full shrink-0">
                      {n.type}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">{n.body}</p>
                  <p className="text-xs text-gray-400 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Settings */}
      {tab === "settings" && prefs && (
        <div className="bg-white rounded-xl shadow p-6 space-y-1">
          <h3 className="font-semibold text-gray-700 mb-5">Push Notification Preferences</h3>
          {(Object.keys(prefs) as (keyof Prefs)[]).map((key) => (
            <div key={key} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
              <p className="text-sm font-medium text-gray-700">{prefLabels[key]}</p>
              <button
                onClick={() => updatePref(key, !prefs[key])}
                className={`relative w-11 h-6 rounded-full transition-colors focus:outline-none ${
                  prefs[key] ? "bg-blue-600" : "bg-gray-300"
                }`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                  prefs[key] ? "translate-x-5" : "translate-x-0"
                }`} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
