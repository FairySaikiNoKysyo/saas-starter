"use client";

import { useEffect, useState } from "react";

export type FlashMessage = { kind: "success" | "error" | "info"; text: string };

const STYLES: Record<FlashMessage["kind"], string> = {
  success:
    "bg-green-600 text-white dark:bg-green-500 dark:text-gray-950",
  error: "bg-red-600 text-white dark:bg-red-500 dark:text-gray-950",
  info: "bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900",
};

// A toast that shows transient messages (from ?billing / ?error / ?message) and
// fades itself out after a few seconds instead of sitting on the page forever.
// It snapshots the messages on mount and strips the query string from the URL
// (via history.replaceState — no navigation/refetch), so a refresh won't
// resurface the toast.
export default function Flash({ messages }: { messages: FlashMessage[] }) {
  const [items] = useState(messages);
  const [show, setShow] = useState(true);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    const t = setTimeout(() => setShow(false), 5000);
    return () => clearTimeout(t);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4 transition-opacity duration-500 ${
        show ? "opacity-100" : "opacity-0"
      }`}
      role="status"
      aria-live="polite"
    >
      {items.map((m, i) => (
        <div
          key={i}
          className={`pointer-events-auto flex w-full max-w-md items-start justify-between gap-3 rounded-lg px-4 py-3 text-sm font-medium shadow-lg ${STYLES[m.kind]}`}
        >
          <span>{m.text}</span>
          <button
            onClick={() => setShow(false)}
            aria-label="Dismiss"
            className="-mr-1 shrink-0 rounded px-1 leading-none opacity-80 hover:opacity-100"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
