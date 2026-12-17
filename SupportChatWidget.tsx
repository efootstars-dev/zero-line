"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Send, X, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type ChatMessage = {
  id: string;
  sender_role: "user" | "support";
  content: string;
  created_at: string;
};

type SupportChatWidgetProps = {
  userId?: string | null;
  userEmail?: string | null;
};

export default function SupportChatWidget({
  userId,
  userEmail,
}: SupportChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !userId) return;

    let cancelled = false;

    async function loadConversation() {
      setLoading(true);
      setStatusNote(null);

      try {
        const supabase = createClient();

        const { data: existingConv, error: convError } = await supabase
          .from("support_conversations")
          .select("id")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (convError) {
          if (!cancelled) {
            setStatusNote(
              "Live chat history is in session mode until the support_conversations table is enabled."
            );
          }
          return;
        }

        let activeConvId = existingConv?.id ?? null;

        if (!activeConvId) {
          const { data: createdConv, error: createErr } = await supabase
            .from("support_conversations")
            .insert({
              user_id: userId,
              customer_email: userEmail ?? null,
              status: "open",
            })
            .select("id")
            .single();

          if (!createErr && createdConv) {
            activeConvId = createdConv.id;
          }
        }

        if (cancelled) return;
        setConversationId(activeConvId);

        if (activeConvId) {
          const { data: msgRows, error: msgError } = await supabase
            .from("support_messages")
            .select("id, sender_role, content, created_at")
            .eq("conversation_id", activeConvId)
            .order("created_at", { ascending: true });

          if (!cancelled && !msgError && msgRows) {
            setMessages(msgRows as ChatMessage[]);
          }
        }
      } catch {
        if (!cancelled) {
          setStatusNote(
            "Unable to sync with database right now. Messages stay visible in this session."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadConversation();

    return () => {
      cancelled = true;
    };
  }, [isOpen, userId, userEmail]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setDraft("");

    const optimisticMsg: ChatMessage = {
      id: `local-${Date.now()}`,
      sender_role: "user",
      content: text,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      if (userId) {
        const supabase = createClient();
        let activeConvId = conversationId;

        if (!activeConvId) {
          const { data: createdConv } = await supabase
            .from("support_conversations")
            .insert({
              user_id: userId,
              customer_email: userEmail ?? null,
              status: "open",
            })
            .select("id")
            .single();

          if (createdConv) {
            activeConvId = createdConv.id;
            setConversationId(createdConv.id);
          }
        }

        if (activeConvId) {
          const { data: savedMsg } = await supabase
            .from("support_messages")
            .insert({
              conversation_id: activeConvId,
              user_id: userId,
              sender_role: "user",
              content: text,
            })
            .select("id, sender_role, content, created_at")
            .single();

          if (savedMsg) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === optimisticMsg.id ? (savedMsg as ChatMessage) : m
              )
            );
          }
        }
      }
    } catch {
      setStatusNote(
        "Message shown locally. Connect support_messages in Supabase to persist across sessions."
      );
    } finally {
      setSending(false);
    }
  }

  if (!userId) return null;

  return (
    <div className="fixed bottom-6 right-6 z-40">
      {isOpen ? (
        <div className="flex h-[440px] w-[340px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-amber-400">
                Member Support Chat
              </p>
              <h2 className="text-sm font-semibold">Start a Conversation</h2>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close support chat"
              className="rounded-lg p-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 text-sm">
            {statusNote && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {statusNote}
              </div>
            )}

            {loading ? (
              <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading conversation...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-900">
                  Need help with your account or reading workspace?
                </p>
                <p className="mt-1">
                  Send a message below to open your support thread.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.sender_role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex ${
                      isUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        isUser
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a message to support..."
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              aria-label="Send message"
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 p-2.5 text-white transition hover:bg-slate-800 disabled:opacity-40"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-2.5 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800"
        >
          <MessageSquare className="h-4 w-4 text-amber-400" />
          <span>Support Chat</span>
        </button>
      )}
    </div>
  );
}
