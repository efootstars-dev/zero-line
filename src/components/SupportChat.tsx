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
    <div className="rounded-xl border border-[#DCE4EC] bg-[#F7F9FB] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4EC] pb-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#008C82]">
            Member Support Chat
          </p>
          <h3 className="mt-1 text-lg font-bold text-[#071521]">
            {isAdmin
              ? "Inbox: Member Conversations"
              : "Direct Support with ZERO LINE"}
          </h3>
        </div>

        <button
          type="button"
          onClick={loadMessages}
          className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-1.5 font-mono text-xs font-medium text-[#071521] transition hover:bg-[#E6ECF2]"
        >
          Refresh
        </button>
      </div>

      {isAdmin && (
        <div className="mt-4 flex flex-wrap gap-2">
          {threads.length === 0 ? (
            <p className="text-xs text-[#536878]">No member messages yet.</p>
          ) : (
            threads.map((email) => {
              const active = email === selectedThreadEmail;
              return (
                <button
                  key={email}
                  type="button"
                  onClick={() => setSelectedThreadEmail(email)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs transition ${
                    active
                      ? "bg-[#071521] font-semibold text-white shadow-sm"
                      : "border border-[#CBD5E1] bg-white text-[#536878] hover:text-[#071521]"
                  }`}
                >
                  {email}
                </button>
              );
            })
          )}
        </div>
      )}

      <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-xl border border-[#DCE4EC] bg-white p-4">
        {loading ? (
          <p className="text-sm text-[#536878]">Loading messages...</p>
        ) : visibleMessages.length === 0 ? (
          <p className="text-sm text-[#536878]">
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
                className={`rounded-xl border px-3.5 py-2.5 text-sm ${
                  isFromAdmin
                    ? "ml-auto max-w-[85%] border-[#F5A623]/40 bg-[#F5A623]/12 text-[#071521]"
                    : "mr-auto max-w-[85%] border-[#DCE4EC] bg-[#F7F9FB] text-[#071521]"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-4 font-mono text-[11px] text-[#536878]">
                  <span className="font-semibold">
                    {isFromAdmin ? "ZERO LINE Support" : msg.customer_email}
                  </span>
                  <span>
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap break-words leading-relaxed">
                  {msg.message}
                </p>
              </div>
            );
          })
        )}
      </div>

      {errorMsg && (
        <p className="mt-3 text-xs font-medium text-[#C4342A]">{errorMsg}</p>
      )}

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
          className="flex-1 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm text-[#071521] placeholder:text-[#94A3B8] focus:border-[#071521] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="rounded-xl bg-[#F5A623] px-5 py-2.5 text-sm font-semibold text-[#071521] shadow-sm transition hover:bg-[#E29514] disabled:opacity-50"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </div>
  );
}
