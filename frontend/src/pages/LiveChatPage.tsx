import { useEffect, useRef, useState } from "react";
import api from "../services/api";
import { useAuth } from "../app/AuthProvider";
import { IconChat, IconSend } from "../components/ui/Icons";

interface Conversation {
  id: string;
  type: string;
  title: string;
  unread_count: number;
}

interface Message {
  id: string;
  sender_id: string;
  sender_name: string;
  content: string;
  created_at: string;
}

export default function LiveChatPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let activeFlag = true;
    api.get("/conversations").then((r) => {
      if (activeFlag) setConversations(r.data);
    });
    return () => {
      activeFlag = false;
      wsRef.current?.close();
    };
  }, []);

  const openConversation = async (c: Conversation) => {
    setActive(c);
    setWsConnected(false);
    const r = await api.get(`/conversations/${c.id}/messages`);
    setMessages([...r.data.items].reverse());

    wsRef.current?.close();
    const token = sessionStorage.getItem("access_token");
    const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
    const wsBase = apiBase.replace(/^http/i, "ws");
    const ws = new WebSocket(`${wsBase}/conversations/ws/${c.id}?token=${token}`);
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      setMessages((prev) => [
        ...prev,
        {
          id: msg.id,
          sender_id: msg.sender_id,
          sender_name: msg.sender_name || (msg.sender_id === user?.id ? "You" : "Member"),
          content: msg.content,
          created_at: msg.created_at,
        },
      ]);
    };
    wsRef.current = ws;
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = () => {
    if (!input.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ content: input }));
    setInput("");
  };

  const createConversation = async () => {
    const r = await api.post("/conversations", {
      type: "SUPPORT",
      title: "Support & Mentorship Chat",
      member_ids: [],
    });
    setConversations((prev) => [r.data, ...prev]);
    openConversation(r.data);
  };

  return (
    <div className="p-4 sm:p-6 h-[calc(100vh-4rem)] max-w-7xl mx-auto">
      <div className="surface-card rounded-2xl h-full flex overflow-hidden">
        {/* Conversations List */}
        <div className="w-72 sm:w-80 bg-white border-r border-slate-200 flex flex-col shrink-0">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">Conversations</h3>
              <p className="text-[11px] text-slate-400">{conversations.length} thread(s)</p>
            </div>
            <button
              type="button"
              onClick={createConversation}
              className="text-xs font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 transition-colors"
            >
              + New Chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {conversations.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs px-4">
                No conversations yet. Click &ldquo;+ New Chat&rdquo; to start.
              </div>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.id}
                  onClick={() => openConversation(c)}
                  className={`p-4 cursor-pointer transition-colors ${
                    active?.id === c.id
                      ? "bg-indigo-50/80 border-l-3 border-indigo-600"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 truncate">{c.title || c.type}</p>
                    {c.unread_count > 0 && (
                      <span className="bg-indigo-600 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center shrink-0">
                        {c.unread_count}
                      </span>
                    )}
                  </div>
                  <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                    {c.type}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col bg-[#F9FAFD] min-w-0">
          {!active ? (
            <div className="flex-1 flex items-center justify-center text-slate-400 p-6">
              <div className="text-center max-w-xs">
                <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <IconChat className="w-6 h-6" />
                </div>
                <p className="font-display text-sm font-bold text-slate-700">Select a conversation</p>
                <p className="text-xs text-slate-400 mt-1">
                  Messages are saved in PostgreSQL and delivered live via WebSockets.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-sm">{active.title || active.type}</h3>
                  <p className="text-[11px] text-slate-400">{active.type}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                    wsConnected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? "bg-emerald-500" : "bg-amber-500"}`} />
                  {wsConnected ? "Live Connected" : "Connecting..."}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {messages.length === 0 && (
                  <div className="text-center py-10 text-slate-400 text-xs">
                    No messages yet. Start the conversation below.
                  </div>
                )}
                {messages.map((m) => {
                  const isMe = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-xs lg:max-w-md px-4 py-2.5 rounded-2xl text-sm ${
                          isMe
                            ? "bg-indigo-600 text-white rounded-br-sm"
                            : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-xs"
                        }`}
                      >
                        {!isMe && (
                          <p className="text-[11px] font-bold text-indigo-600 mb-1">{m.sender_name}</p>
                        )}
                        <p className="leading-relaxed">{m.content}</p>
                        <p className={`text-[10px] mt-1 ${isMe ? "text-indigo-200" : "text-slate-400"}`}>
                          {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <div className="p-4 bg-white border-t border-slate-200 flex gap-2.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                  placeholder="Write a message and press Enter..."
                  className="flex-1 border border-slate-300 rounded-xl px-4 py-2.5 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={sendMessage}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <IconSend className="w-4 h-4" />
                  Send
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
