"use client";

import { useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };

export default function AiChat({
  orgId,
  initialMessages,
  initialUsed,
  limit,
}: {
  orgId: string;
  initialMessages: Msg[];
  initialUsed: number;
  limit: number;
}) {
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [used, setUsed] = useState(initialUsed);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const atLimit = used >= limit;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading || atLimit) return;
    setMessages((m) => [...m, { role: "user", content: q }]);
    setInput("");
    setLoading(true);
    setNotice("");
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgId, message: q }),
      });
      const data = await res.json();
      if (res.status === 402) {
        setNotice(data.error);
        setUsed(data.limit);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Request failed");
      setMessages((m) => [...m, { role: "assistant", content: data.answer }]);
      setUsed(data.used);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "⚠️ " + (err as Error).message },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2">
        <p className="text-sm font-medium text-gray-700">AI Assistant</p>
        <span className="text-xs text-gray-400">
          {used} / {limit} messages used
        </span>
      </div>
      <div className="max-h-72 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-center text-sm text-gray-400">
            Ask the assistant anything. Usage counts against your plan.
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : "text-left"}>
            <span
              className={`inline-block max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                m.role === "user"
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-900"
              }`}
            >
              {m.content}
            </span>
          </div>
        ))}
        {loading && <p className="text-sm text-gray-400">Thinking…</p>}
      </div>
      {notice && (
        <p className="mx-4 mb-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {notice}
        </p>
      )}
      <form onSubmit={send} className="flex gap-2 border-t border-gray-200 p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={atLimit}
          placeholder={atLimit ? "Limit reached — upgrade to Pro" : "Message the assistant…"}
          className="flex-1 rounded-full border border-gray-300 px-4 py-2 text-sm focus:border-gray-900 focus:outline-none disabled:bg-gray-50"
        />
        <button
          disabled={loading || atLimit || !input.trim()}
          className="rounded-full bg-gray-900 px-5 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
