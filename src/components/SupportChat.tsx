"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

type SupportMessage = {
  id: string;
  user_id: string | null;
  customer_email: string;
  sender_role: "student" | "admin";
  message: string;
  created_at: string;
};

type SupportChatProps = {
  userEmail: string;
};

export default function SupportChat({ userEmail }: SupportChatProps) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedThreadEmail, setSelectedThreadEmail] = useState<string>("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadMessages() {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/support", { cache: "no-store" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to load support messages");
      }
      const data = await res.json();
      const list: SupportMessage[] = Array.isArray(data.messages)
        ? data.messages
        : [];
      setMessages(list);
      setIsAdmin(Boolean(data.isAdmin));

      if (data.isAdmin && list.length > 0) {
        setSelectedThreadEmail(
          (prev) => prev || list[list.length - 1].customer_email
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load chat messages"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMessages();
  }, []);

  const threads = useMemo(() => {
    const emails = new Set<string>();
    for (const msg of messages) {
      if (msg.customer_email) {
        emails.add(msg.customer_email);
      }
    }
    return Array.from(emails);
  }, [messages]);

  const visibleMessages = useMemo(() => {
    if (!isAdmin) return messages;
    if (!selectedThreadEmail) return [];
    return messages.filter((msg) => msg.customer_email === selectedThreadEmail);
  }, [isAdmin, messages, selectedThreadEmail]);

  const activeThreadUserId = useMemo(() => {
    if (!isAdmin || !selectedThreadEmail) return null;
    const match = messages.find(
      (msg) => msg.customer_email === selectedThreadEmail && msg.user_id
    );
    return match?.user_id ?? null;
  }, [isAdmin, messages, selectedThreadEmail]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    if (isAdmin && !selectedThreadEmail) {
      setErrorMsg("Select a member conversation first.");
      return;
    }

    setSending(true);
    setErrorMsg(null);

    try {
      const payload = isAdmin
        ? {
            message: text,
            senderRole: "admin",
            customerEmail: selectedThreadEmail,
            userId: activeThreadUserId,
          }
        : {
            message: text,
            senderRole: "student",
          };

      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to send message");
      }

      const data = await res.json();
      if (data.message) {
        setMessages((prev) => [...prev, data.message]);
      }
      setDraft("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error sending message"
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-gold">
            Member Support Chat
          </p>
          <h2 className="mt-1 text-xl font-semibold text-white">
            {isAdmin
              ? "Inbox — Member Conversations"
              : "Direct Support with ZERO LINE"}
          </h2>
        </div>

        <button
          type="button"
          onClick={loadMessages}
          className="rounded-md border border-white/15 bg-surfaceElevated px-3 py-1.5 font-mono text-xs text-slate-300 transition hover:text-white"
        >
          Refresh
        </button>
      </div>

      {isAdmin && (
        <div className="mt-4 flex flex-wrap gap-2">
          {threads.length === 0 ? (
            <p className="text-xs text-slate-400">No member messages yet.</p>
          ) : (
            threads.map((email) => {
              const active = email === selectedThreadEmail;
              return (
                <button
                  key={email}
                  type="button"
                  onClick={() => setSelectedThreadEmail(email)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs transition ${
                    active
                      ? "bg-gold text-obsidian font-semibold"
                      : "border border-white/15 bg-surfaceElevated text-slate-300 hover:text-white"
                  }`}
                >
                  {email}
                </button>
              );
            })
          )}
        </div>
      )}

      <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-lg border border-white/10 bg-obsidian/70 p-4">
        {loading ? (
          <p className="text-sm text-slate-400">Loading messages...</p>
        ) : visibleMessages.length === 0 ? (
          <p className="text-sm text-slate-400">
            {isAdmin
              ? "Select an email above to view and reply to messages."
              : `No messages yet. Send a message below as ${userEmail}.`}
          </p>
        ) : (
          visibleMessages.map((msg) => {
            const isFromAdmin = msg.sender_role === "admin";
            return (
              <div
                key={msg.id}
                className={`rounded-lg border px-3.5 py-2.5 text-sm ${
                  isFromAdmin
                    ? "ml-auto max-w-[85%] border-gold/40 bg-gold/10 text-white"
                    : "mr-auto max-w-[85%] border-white/10 bg-surfaceElevated text-slate-100"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-4 font-mono text-[11px] text-slate-400">
                  <span>
                    {isFromAdmin ? "ZERO LINE Support" : msg.customer_email}
                  </span>
                  <span>
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap break-words">{msg.message}</p>
              </div>
            );
          })
        )}
      </div>

      {errorMsg && <p className="mt-3 text-xs text-red-400">{errorMsg}</p>}

      <form onSubmit={handleSend} className="mt-4 flex gap-3">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            isAdmin
              ? "Write a reply to this member..."
              : "Type your question or support request..."
          }
          className="flex-1 rounded-md border border-white/15 bg-obsidian px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-gold focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="rounded-md bg-gold px-5 py-2.5 text-sm font-semibold text-obsidian transition hover:bg-goldLight disabled:opacity-50"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </div>
  );
}
