import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarRange,
  Users,
  MessageSquare,
  MessageCircleQuestion,
  Store,
  CalendarCheck,
  UserCircle,
  LogOut,
  Menu,
  X,
  ChevronRight,
  BookOpen,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../api/client";
import { Avatar, Badge, cn } from "./ui";
import Logo from "./Logo";
import NotificationCenter from "./NotificationCenter";
import GuideModal from "./GuideModal";
import BackToTop from "./BackToTop";

const navByRole = {
  admin: [
    { to: "/app", end: true, label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/expos", label: "Expos", icon: CalendarRange },
    { to: "/app/users", label: "Users", icon: Users },
    { to: "/app/messages", label: "Messages", icon: MessageSquare, unread: true },
    { to: "/app/feedback", label: "Feedback", icon: MessageCircleQuestion },
  ],
  exhibitor: [
    { to: "/app", end: true, label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/expos", label: "Browse Expos", icon: CalendarRange },
    { to: "/app/profile", label: "My Profile", icon: UserCircle },
    { to: "/app/messages", label: "Messages", icon: MessageSquare, unread: true },
    { to: "/app/feedback", label: "Feedback", icon: MessageCircleQuestion },
  ],
  attendee: [
    { to: "/app", end: true, label: "Dashboard", icon: LayoutDashboard },
    { to: "/app/expos", label: "Browse Expos", icon: CalendarRange },
    { to: "/app/exhibitors", label: "Exhibitors", icon: Store },
    { to: "/app/schedule", label: "My Schedule", icon: CalendarCheck },
    { to: "/app/messages", label: "Messages", icon: MessageSquare, unread: true },
    { to: "/app/feedback", label: "Feedback", icon: MessageCircleQuestion },
  ],
};

const roleLabel = { admin: "Organizer", exhibitor: "Exhibitor", attendee: "Attendee" };

const pageTitleFor = (pathname, role) => {
  if (pathname === "/app") return "Dashboard";
  if (pathname === "/app/expos") return role === "admin" ? "Expos" : "Browse expos";
  if (pathname.startsWith("/app/expos/")) {
    return role === "admin" ? "Expo workspace" : "Expo details";
  }
  if (pathname === "/app/users") return "Users";
  if (pathname === "/app/profile") return "My profile";
  if (pathname === "/app/schedule") return "My schedule";
  if (pathname === "/app/exhibitors") return "Exhibitors";
  if (pathname.startsWith("/app/exhibitors/")) return "Exhibitor profile";
  if (pathname === "/app/messages") return "Messages";
  if (pathname === "/app/feedback") return "Feedback";
  return "Workspace";
};

const Brand = () => (
  <div className="flex items-center gap-2.5">
    <Logo size={36} />
    <div className="leading-tight">
      <p className="text-sm font-bold text-white">EventSphere</p>
      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
        Expo Management
      </p>
    </div>
  </div>
);

const NavItems = ({ user, unread, onNavigate }) => {
  const items = navByRole[user.role] || navByRole.attendee;
  return (
    <nav className="flex flex-1 flex-col gap-1 px-3">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                isActive
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-900/30"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )
            }
          >
            <Icon size={18} />
            <span className="flex-1">{item.label}</span>
            {item.unread && unread > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
            <ChevronRight
              size={14}
              className="opacity-0 transition group-hover:opacity-60"
            />
          </NavLink>
        );
      })}
    </nav>
  );
};

const UserPanel = ({ user, onLogout }) => (
  <div className="mx-3 mb-3 rounded-xl bg-slate-800/70 p-3">
    <div className="flex items-center gap-3">
      <Avatar name={user.name} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{user.name}</p>
        <p className="truncate text-[11px] text-slate-400">{user.email}</p>
      </div>
      <button
        onClick={onLogout}
        title="Log out"
        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-700 hover:text-white"
      >
        <LogOut size={16} />
      </button>
    </div>
    <div className="mt-2 flex items-center justify-between">
      <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
        {roleLabel[user.role]}
      </span>
      <Badge tone="green" dot>
        Online
      </Badge>
    </div>
  </div>
);

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const { data } = await api.get("/messages/unread/count");
        if (active) setUnread(data.count || 0);
      } catch {
        /* ignore */
      }
    };
    load();
    const interval = setInterval(load, 60000);
    const onRefresh = (event) => {
      const scope = event.detail?.scope;
      if (!scope || scope === "messages" || scope === "notifications") load();
    };
    const onMessage = (event) => {
      const m = event.detail;
      // Socket events also reach the sender's own tabs; only incoming messages count.
      if (m && String(m.receiver) === String(user._id)) {
        setUnread((u) => u + 1);
      }
    };
    window.addEventListener("es:refresh", onRefresh);
    window.addEventListener("es:message", onMessage);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("es:refresh", onRefresh);
      window.removeEventListener("es:message", onMessage);
    };
  }, [user._id]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const pageTitle = pageTitleFor(location.pathname, user.role);
  const roleName = roleLabel[user.role] || "Member";

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-slate-900 lg:flex">
        <div className="flex h-16 items-center border-b border-slate-800 px-5">
          <Brand />
        </div>
        <div className="flex flex-1 flex-col overflow-y-auto py-4">
          <NavItems user={user} unread={unread} />
          <div className="mt-auto space-y-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="mx-3 flex w-[calc(100%-1.5rem)] items-center gap-3 rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2.5 text-left text-sm font-medium text-slate-300 transition hover:border-indigo-500/40 hover:bg-slate-800 hover:text-white"
            >
              <BookOpen size={17} className="text-indigo-400" />
              <span className="flex-1">User Guide</span>
              <span className="rounded-md bg-slate-700/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-300">
                Help
              </span>
            </button>
            <UserPanel user={user} onLogout={handleLogout} />
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-72 flex-col bg-slate-900 shadow-2xl animate-fade-in">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
              <Brand />
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-1 flex-col overflow-y-auto py-4">
              <NavItems user={user} unread={unread} onNavigate={() => setMobileOpen(false)} />
              <div className="mt-auto space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setGuideOpen(true);
                  }}
                  className="mx-3 flex w-[calc(100%-1.5rem)] items-center gap-3 rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2.5 text-left text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
                >
                  <BookOpen size={17} className="text-indigo-400" />
                  <span className="flex-1">User Guide</span>
                </button>
                <UserPanel user={user} onLogout={handleLogout} />
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="lg:pl-64">
        {/* Mobile header */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xl lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="flex flex-1 items-center gap-2">
            <Logo size={28} />
            <span className="text-sm font-bold text-slate-900">EventSphere</span>
            <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 sm:inline">
              {pageTitle}
            </span>
          </div>
          <NotificationCenter offsetClass="-right-[4.5rem]" />
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            aria-label="Open user guide"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-indigo-600"
          >
            <BookOpen size={16} />
          </button>
          <Avatar name={user.name} size="sm" />
        </header>

        {/* Desktop topbar */}
        <header className="sticky top-0 z-20 hidden border-b border-slate-200 bg-white/85 backdrop-blur-xl lg:block">
          <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-indigo-500">
                {roleName} workspace
              </p>
              <h2 className="truncate text-lg font-bold tracking-tight text-slate-900">
                {pageTitle}
              </h2>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-indigo-600"
              >
                <BookOpen size={15} /> Guide
              </button>
              <NotificationCenter />
              <div className="ml-1 flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 shadow-sm">
                <Avatar name={user.name} size="sm" />
                <div className="leading-tight">
                  <p className="max-w-[130px] truncate text-xs font-semibold text-slate-800">
                    {user.name}
                  </p>
                  <p className="text-[10px] text-slate-500">{roleName}</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>

      <BackToTop />
      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} role={user.role} />
    </div>
  );
}
