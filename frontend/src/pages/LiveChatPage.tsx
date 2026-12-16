import { useEffect, useRef, useState } from "react";
import api from "../services/api";
import { useAuth } from "../app/AuthProvider";

interface Conversation { id: string; type: string; title: string; unread_count: number }
interface Message {
  id: string; sender_id: string; sender_name: string;
  content: string; created_at: string;
}

export default function LiveChatPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api.get("/conversations").then((r) => setConversations(r.data));
    return () => { wsRef.current?.close(); };
  }, []);

  const openConversation = async (c: Conversation) => {
    setActive(c);
    const r = await api.get(`/conversations/${c.id}/messages`);
    setMessages([...r.data.items].reverse());

    wsRef.current?.close();
    const token = sessionStorage.getItem("access_token");
    const ws = new WebSocket(`ws://localhost:8000/api/v1/conversations/ws/${c.id}?token=${token}`);
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      setMessages((prev) => [...prev, {
        id: msg.id, sender_id: msg.sender_id,
        sender_name: "You", content: msg.content, created_at: msg.created_at,
      }]);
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
    const r = await api.post("/conversations", { type: "SUPPORT", title: "Support Chat", member_ids: [] });
    setConversations((prev) => [r.data, ...prev]);
    openConversation(r.data);
  };

  return (
    <div className="flex h-full bg-gray-50">
      {/* Sidebar */}
      <div className="w-72 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-gray-700">Conversations</h3>
          <button onClick={createConversation}
            className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded-lg hover:bg-blue-700 transition-colors">
            New
          </button>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
          {conversations.length === 0 && (
            <div className="text-center py-10 text-gray-400 text-sm p-4">
              No conversations yet. Click New to start.
            </div>
          )}
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => openConversation(c)}
              className={`p-4 cursor-pointer hover:bg-gray-50 transition-colors ${
                active?.id === c.id ? "bg-blue-50 border-l-2 border-blue-500" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-800 truncate">{c.title || c.type}</p>
                {c.unread_count > 0 && (
                  <span className="bg-blue-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center shrink-0">
                    {c.unread_count}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">{c.type}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Chat window */}
      <div className="flex-1 flex flex-col">
        {!active ? (
          <div className="flex-1 flex items-center justify-center text-gray-400">
            <div className="text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl text-gray-400">?</span>
              </div>
              <p className="text-sm font-medium">Select a conversation</p>
              <p className="text-xs text-gray-400 mt-1">or create a new one</p>
            </div>
          </div>
        ) : (
          <>
            <div className="p-4 bg-white border-b border-gray-200">
              <h3 className="font-semibold text-gray-700">{active.title || active.type}</h3>
              <p className="text-xs text-gray-400">{active.type}</p>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 && (
                <div className="text-center py-8 text-gray-400 text-sm">
                  No messages yet. Say hello!
                </div>
              )}
              {messages.map((m) => {
                const isMe = m.sender_id === user?.id;
                return (
                  <div key={m.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl text-sm ${
                      isMe ? "bg-blue-600 text-white" : "bg-white text-gray-800 shadow-sm border border-gray-100"
                    }`}>
                      {!isMe && (
                        <p className="text-xs font-medium text-blue-500 mb-1">{m.sender_name}</p>
                      )}
                      <p>{m.content}</p>
                      <p className={`text-xs mt-1 ${isMe ? "text-blue-200" : "text-gray-400"}`}>
                        {new Date(m.created_at).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div className="p-4 bg-white border-t border-gray-200 flex gap-3">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                placeholder="Type a message and press Enter..."
                className="flex-1 border border-gray-300 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button onClick={sendMessage}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-xl text-sm font-medium transition-colors">
                Send
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
