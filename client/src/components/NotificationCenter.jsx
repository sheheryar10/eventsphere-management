import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, BellRing, CheckCheck, ChevronRight, RefreshCw, Trash2, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const timeAgo = (iso) => {
  const then = new Date(iso).getTime();
  if (!then || Number.isNaN(then)) return "";
  const diff = Math.max(Date.now() - then, 0);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(then).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const toneDot = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  error: "bg-rose-500",
  info: "bg-indigo-500",
};

export default function NotificationCenter({ offsetClass = "right-0" }) {
  const {
    notifications = [],
    unreadNotifs = 0,
    markNotifsRead,
    markNotifRead,
    deleteNotif,
    clearNotifs,
    loadNotifications,
  } = useAuth();
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const boxRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onDown = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target)) {
        markNotifsRead?.();
        setOpen(false);
      }
    };
    const onKey = (event) => {
      if (event.key === "Escape") {
        markNotifsRead?.();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, markNotifsRead]);

  const closePanel = () => {
    markNotifsRead?.();
    setOpen(false);
  };

  const toggle = () => {
    if (open) {
      closePanel();
    } else {
      setOpen(true);
      // Pull the persisted list from MongoDB so every device stays in sync.
      loadNotifications?.();
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await loadNotifications?.();
    } finally {
      setRefreshing(false);
    }
  };

  const openItem = (item) => {
    if (!item.read) markNotifRead?.(item._id || item.id);
    setOpen(false);
    if (item.link) navigate(item.link);
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={`Notifications${unreadNotifs ? ` (${unreadNotifs} unread)` : ""}`}
        aria-expanded={open}
        className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-indigo-600"
      >
        {unreadNotifs > 0 ? <BellRing size={17} /> : <Bell size={17} />}
        {unreadNotifs > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadNotifs > 9 ? "9+" : unreadNotifs}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute top-11 z-50 w-[min(22rem,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 animate-fade-in ${offsetClass}`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              <p className="text-[10px] text-slate-400">
                {notifications.length
                  ? `${notifications.length} recent update${notifications.length === 1 ? "" : "s"} · saved to your account`
                  : "No updates yet"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={refresh}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600"
                aria-label="Refresh notifications"
                title="Refresh"
              >
                <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
              </button>
              {unreadNotifs > 0 && (
                <button
                  type="button"
                  onClick={() => markNotifsRead?.()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <CheckCheck size={13} /> Mark all read
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                  <Bell size={19} />
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-700">You're all caught up</p>
                <p className="mt-1 max-w-[15rem] text-[11px] leading-relaxed text-slate-400">
                  Approvals, booth allocations, replies and messages will appear here in real
                  time and stay saved for your next visit.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const key = item.id || item._id;
                return (
                  <div
                    key={key}
                    className={`group relative flex w-full items-start gap-2.5 border-b border-slate-50 transition hover:bg-slate-50 ${
                      item.read ? "" : "bg-indigo-50/40"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openItem(item)}
                      className={`flex w-full cursor-pointer items-start gap-2.5 px-4 py-3 pr-8 text-left ${
                        item.link ? "" : "cursor-default"
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          item.read ? "bg-slate-200" : toneDot[item.type] || "bg-indigo-500"
                        }`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-slate-800">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block break-words text-[11px] leading-relaxed text-slate-500">
                          {item.message}
                        </span>
                        <span className="mt-1 block text-[10px] font-medium text-slate-400">
                          {timeAgo(item.createdAt)}
                        </span>
                      </span>
                      {item.link && (
                        <ChevronRight size={14} className="mt-1 shrink-0 text-slate-300" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNotif?.(item._id || item.id)}
                      className="absolute right-2 top-2 cursor-pointer rounded-md p-1 text-slate-300 opacity-0 transition hover:bg-rose-50 hover:text-rose-500 group-hover:opacity-100"
                      aria-label="Delete notification"
                      title="Delete"
                    >
                      <X size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {notifications.length > 0 && (
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-3 py-2">
              <button
                type="button"
                onClick={() => clearNotifs?.()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-white hover:text-rose-600"
              >
                <Trash2 size={12} /> Clear all
              </button>
              <span className="text-[10px] text-slate-400">Stored in your account · latest 50</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
