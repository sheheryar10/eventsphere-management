import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  MessageSquare,
  Plus,
  Search,
  Send,
  Users,
} from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Spinner,
  cn,
} from "../../components/ui";
import { timeAgo } from "../../utils/format";

const roleLabel = { admin: "Organizer", exhibitor: "Exhibitor", attendee: "Attendee" };
const nameOf = (u) => u?.companyName || u?.company?.name || u?.name || "User";
const logoSrc = (u) => u?.logoUrl || u?.company?.logoUrl || undefined;

const mergeById = (prev, incoming) => {
  const seen = new Set(prev.map((c) => String(c.user?._id)));
  return [...prev, ...incoming.filter((c) => c.user && !seen.has(String(c.user._id)))];
};

export default function Messages() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const toParam = searchParams.get("to");

  /* ------------------------------------------------------- conversations */
  const [conversations, setConversations] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMoreList, setLoadingMoreList] = useState(false);
  const [listPage, setListPage] = useState(1);
  const [listHasMore, setListHasMore] = useState(false);

  /* ---------------------------------------------------------------- chat */
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [oldest, setOldest] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const selectedRef = useRef(null);
  selectedRef.current = selected;
  const scrollRef = useRef(null);
  const lastSeenRef = useRef(null);
  const restoreScrollRef = useRef(null);

  /* ---------------------------------------------------------- new chat */
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dirQuery, setDirQuery] = useState("");
  const [directory, setDirectory] = useState([]);
  const [dirLoading, setDirLoading] = useState(false);

  const loadConversations = useCallback(async (page = 1) => {
    try {
      const { data } = await api.get(`/messages/conversations?page=${page}&limit=30`);
      const items = Array.isArray(data) ? data : data.items || [];
      setConversations((prev) => (page === 1 ? items : mergeById(prev, items)));
      setListPage(page);
      setListHasMore(Boolean(data.hasMore));
    } catch {
      /* keep the current list on refresh errors */
    } finally {
      setLoadingList(false);
      setLoadingMoreList(false);
    }
  }, []);

  const loadMoreConversations = () => {
    if (loadingMoreList || !listHasMore) return;
    setLoadingMoreList(true);
    loadConversations(listPage + 1);
  };

  const openChat = async (target) => {
    if (!target?._id) return;
    setSelected(target);
    setChatLoading(true);
    setMessages([]);
    setHasMore(false);
    setOldest(null);
    lastSeenRef.current = null;
    restoreScrollRef.current = null;
    try {
      const { data } = await api.get(`/messages/${target._id}?limit=60`);
      setSelected(data.user || target);
      setMessages(data.messages || []);
      setHasMore(Boolean(data.hasMore));
      setOldest(data.oldest || null);
      // Reading a conversation marks it read, so refresh counts in the sidebar.
      loadConversations(1);
      window.dispatchEvent(new CustomEvent("es:refresh", { detail: { scope: "messages" } }));
    } catch (err) {
      toast(getErrorMessage(err, "Could not open conversation"), "error");
    } finally {
      setChatLoading(false);
    }
  };

  const loadOlder = async () => {
    if (!selected || !oldest || loadingOlder) return;
    setLoadingOlder(true);
    const el = scrollRef.current;
    restoreScrollRef.current = { prevHeight: el?.scrollHeight || 0 };
    try {
      const { data } = await api.get(
        `/messages/${selected._id}?before=${encodeURIComponent(oldest)}&limit=60`
      );
      const incoming = data.messages || [];
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m._id));
        return [...incoming.filter((m) => !seen.has(m._id)), ...prev];
      });
      setHasMore(Boolean(data.hasMore));
      if (incoming.length) setOldest(data.oldest || oldest);
    } catch (err) {
      restoreScrollRef.current = null;
      toast(getErrorMessage(err, "Could not load earlier messages"), "error");
    } finally {
      setLoadingOlder(false);
    }
  };

  useEffect(() => {
    loadConversations(1);
  }, [loadConversations]);

  // Deep link: /app/messages?to=<userId>
  useEffect(() => {
    if (!toParam) return;
    api
      .get(`/users/${toParam}`)
      .then(({ data }) => openChat(data))
      .catch((err) => toast(getErrorMessage(err, "User not found"), "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toParam]);

  /* -------------------------------------------------------- live updates */
  useEffect(() => {
    const onMessage = (event) => {
      const m = event.detail;
      if (!m?._id) return;
      const mine = String(m.sender) === String(user._id);
      const otherId = mine ? m.receiver : m.sender;

      if (selectedRef.current && String(selectedRef.current._id) === String(otherId)) {
        setMessages((prev) => (prev.some((x) => x._id === m._id) ? prev : [...prev, m]));
        if (!mine) {
          // Mark the incoming message read; the sender gets a live receipt.
          api
            .get(`/messages/${otherId}?limit=1`)
            .then(() =>
              window.dispatchEvent(
                new CustomEvent("es:refresh", { detail: { scope: "messages" } })
              )
            )
            .catch(() => {});
        }
      }
      loadConversations(1);
    };

    const onRead = (event) => {
      const { by, readAt } = event.detail || {};
      if (!by) return;
      setMessages((prev) => {
        let changed = false;
        const next = prev.map((m) => {
          if (
            String(m.sender) === String(user._id) &&
            String(m.receiver) === String(by) &&
            !m.readAt
          ) {
            changed = true;
            return { ...m, readAt };
          }
          return m;
        });
        return changed ? next : prev;
      });
      // Clear "my" preview unread badge? Only the other side reads; just refresh list.
      loadConversations(1);
    };

    window.addEventListener("es:message", onMessage);
    window.addEventListener("es:read", onRead);
    return () => {
      window.removeEventListener("es:message", onMessage);
      window.removeEventListener("es:read", onRead);
    };
  }, [user._id, loadConversations]);

  /* ------------------------------------------------------------- scroll */
  const lastMessageId = messages.length ? messages[messages.length - 1]._id : null;

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (restoreScrollRef.current && el) {
      const { prevHeight } = restoreScrollRef.current;
      el.scrollTop = el.scrollHeight - prevHeight;
      restoreScrollRef.current = null;
    }
  }, [messages]);

  useEffect(() => {
    if (!lastMessageId || !messages.length) return;
    if (lastSeenRef.current === lastMessageId) return;
    lastSeenRef.current = lastMessageId;
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lastMessageId, messages.length]);

  /* ------------------------------------------------------ new chat picker */
  useEffect(() => {
    if (!pickerOpen) return;
    let active = true;
    setDirLoading(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (dirQuery.trim()) params.set("search", dirQuery.trim());
        const { data } = await api.get(`/users/directory?${params.toString()}`);
        if (active) setDirectory(Array.isArray(data) ? data : []);
      } catch {
        if (active) setDirectory([]);
      } finally {
        if (active) setDirLoading(false);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pickerOpen, dirQuery]);

  const closePicker = () => {
    setPickerOpen(false);
    setDirQuery("");
  };

  const startChatFromPicker = (person) => {
    closePicker();
    openChat(person);
  };

  /* --------------------------------------------------------------- send */
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || !selected || sending) return;
    setSending(true);
    try {
      const { data } = await api.post("/messages", {
        to: selected._id,
        content: text.trim(),
      });
      setMessages((prev) => (prev.some((x) => x._id === data._id) ? prev : [...prev, data]));
      setText("");
      loadConversations(1);
    } catch (err) {
      toast(getErrorMessage(err, "Message could not be sent"), "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Messages"
        subtitle="Chat with organizers, exhibitors and attendees in real time."
      />

      <Card className="overflow-hidden">
        <div className="grid h-[calc(100vh-240px)] min-h-[540px] md:grid-cols-[320px_1fr]">
          {/* Conversation list */}
          <aside
            className={cn(
              "flex-col border-r border-slate-200 bg-white",
              selected ? "hidden md:flex" : "flex"
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Conversations</h2>
              <div className="flex items-center gap-2">
                <Badge tone="slate">{conversations.length}</Badge>
                <Button size="xs" variant="soft" onClick={() => setPickerOpen(true)}>
                  <Plus size={13} /> New chat
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingList ? (
                <div className="flex justify-center py-10">
                  <Spinner />
                </div>
              ) : conversations.length ? (
                <>
                  {conversations.map((c) => {
                    const active = selected && String(selected._id) === String(c.user._id);
                    return (
                      <button
                        key={c.user._id}
                        onClick={() => openChat(c.user)}
                        className={cn(
                          "flex w-full items-start gap-3 border-b border-slate-50 px-4 py-3.5 text-left transition",
                          active ? "bg-indigo-50/70" : "hover:bg-slate-50"
                        )}
                      >
                        <Avatar name={nameOf(c.user)} src={logoSrc(c.user)} size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {nameOf(c.user)}
                            </p>
                            <span className="shrink-0 text-[10px] text-slate-400">
                              {timeAgo(c.lastMessage?.createdAt)}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span
                              className={cn(
                                "truncate text-xs",
                                c.unread > 0 ? "font-medium text-slate-700" : "text-slate-500"
                              )}
                            >
                              {c.lastMessage?.fromMe ? "You: " : ""}
                              {c.lastMessage?.content}
                            </span>
                            {c.unread > 0 && (
                              <span className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">
                                {c.unread}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                            {roleLabel[c.user.role] || c.user.role}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {listHasMore && (
                    <div className="p-3 text-center">
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={loadingMoreList}
                        onClick={loadMoreConversations}
                      >
                        Load older conversations
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="px-5 py-10 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                    <MessageSquare size={20} />
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-700">No conversations yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Start a chat from an exhibitor's profile or search the directory.
                  </p>
                  <Button
                    size="sm"
                    variant="soft"
                    className="mt-4"
                    onClick={() => setPickerOpen(true)}
                  >
                    <Plus size={13} /> Start a new chat
                  </Button>
                </div>
              )}
            </div>
          </aside>

          {/* Chat panel */}
          <section className={cn("flex-col bg-slate-50/60", selected ? "flex" : "hidden md:flex")}>
            {selected ? (
              <>
                <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
                  <button
                    onClick={() => setSelected(null)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <Avatar name={nameOf(selected)} src={logoSrc(selected)} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {nameOf(selected)}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {selected.name}
                      {selected.role ? ` · ${roleLabel[selected.role] || selected.role}` : ""}
                    </p>
                  </div>
                  <Badge tone="green" dot>
                    Live
                  </Badge>
                </div>

                <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                  {chatLoading ? (
                    <div className="flex h-full items-center justify-center">
                      <Spinner />
                    </div>
                  ) : messages.length ? (
                    <div className="space-y-3">
                      {hasMore && (
                        <div className="pb-1 text-center">
                          <Button
                            size="xs"
                            variant="outline"
                            loading={loadingOlder}
                            onClick={loadOlder}
                          >
                            Load earlier messages
                          </Button>
                        </div>
                      )}
                      {messages.map((m) => {
                        const mine = String(m.sender) === String(user._id);
                        return (
                          <div
                            key={m._id}
                            className={cn("flex", mine ? "justify-end" : "justify-start")}
                          >
                            <div
                              className={cn(
                                "max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm sm:max-w-[68%]",
                                mine
                                  ? "rounded-br-md bg-indigo-600 text-white"
                                  : "rounded-bl-md border border-slate-100 bg-white text-slate-700"
                              )}
                            >
                              <p className="whitespace-pre-wrap break-words leading-relaxed">
                                {m.content}
                              </p>
                              <p
                                className={cn(
                                  "mt-1 flex items-center justify-end gap-1 text-[10px]",
                                  mine ? "text-indigo-200" : "text-slate-400"
                                )}
                              >
                                {timeAgo(m.createdAt)}
                                {mine &&
                                  (m.readAt ? (
                                    <span title="Read">
                                      <CheckCheck size={13} className="text-sky-200" />
                                    </span>
                                  ) : (
                                    <span title="Sent">
                                      <Check size={12} className="text-indigo-200/80" />
                                    </span>
                                  ))}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-indigo-500 shadow-sm">
                        <MessageSquare size={22} />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-slate-800">No messages yet</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Say hello to {nameOf(selected)} and start the conversation.
                      </p>
                    </div>
                  )}
                </div>

                <form
                  onSubmit={send}
                  className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 sm:p-4"
                >
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={`Message ${nameOf(selected)}…`}
                    maxLength={2000}
                    aria-label="Message text"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <Button type="submit" loading={sending} disabled={!text.trim()}>
                    <Send size={15} />
                    <span className="hidden sm:inline">Send</span>
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-6">
                <EmptyState
                  icon={MessageSquare}
                  title="Select a conversation"
                  description="Choose a chat from the left, or start a new one from the user directory."
                  className="border-0 bg-transparent"
                  action={
                    <Button size="sm" variant="soft" onClick={() => setPickerOpen(true)}>
                      <Plus size={13} /> New chat
                    </Button>
                  }
                />
              </div>
            )}
          </section>
        </div>
      </Card>

      {/* New chat picker */}
      <Modal
        open={pickerOpen}
        onClose={closePicker}
        title="New conversation"
        maxWidth="max-w-md"
        footer={
          <Button variant="ghost" onClick={closePicker}>
            Close
          </Button>
        }
      >
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-[38px] text-slate-400"
          />
          <Input
            label="Find a person"
            placeholder="Name, company or email…"
            className="[&_input]:pl-10"
            value={dirQuery}
            onChange={(e) => setDirQuery(e.target.value)}
            autoFocus
          />
        </div>

        <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-slate-100">
          {dirLoading ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : directory.length ? (
            <ul className="divide-y divide-slate-100">
              {directory.map((p) => (
                <li key={p._id}>
                  <button
                    type="button"
                    onClick={() => startChatFromPicker(p)}
                    className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-indigo-50/60"
                  >
                    <Avatar name={nameOf(p)} src={logoSrc(p)} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{nameOf(p)}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {roleLabel[p.role] || p.role}
                        {p.companyName && p.companyName !== p.name ? ` · ${p.name}` : ""}
                      </p>
                    </div>
                    <MessageSquare size={14} className="shrink-0 text-indigo-500" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center px-4 py-8 text-center">
              <Users size={20} className="text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-600">No one found</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Only verified, active accounts appear in the directory.
              </p>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
