import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  CalendarCheck,
  CalendarDays,
  Clock,
  MapPin,
  Presentation,
  Sparkles,
  Store,
  Ticket,
  Users,
} from "lucide-react";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import useRefresh from "../../hooks/useRefresh";
import ExpoCard from "../../components/ExpoCard";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageLoader,
  StatCard,
} from "../../components/ui";
import { fmtDate, fmtRange, fmtTime, gradientFor } from "../../utils/format";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

export default function AttendeeDashboard() {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState({ expos: [], sessions: [] });
  const [schedule, setSchedule] = useState({ registered: [], bookmarked: [] });
  const [expos, setExpos] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [{ data: regs }, { data: sch }, { data: expoList }] = await Promise.all([
        api.get("/registrations/mine"),
        api.get("/sessions/mine"),
        api.get("/expos"),
      ]);
      setRegistrations(regs);
      setSchedule(sch);
      setExpos(expoList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRefresh(load, ["expos", "sessions"]);

  const registeredExpoIds = useMemo(
    () => new Set(registrations.expos.map((r) => r.expo?._id).filter(Boolean)),
    [registrations.expos]
  );

  const upcomingSessions = useMemo(
    () =>
      schedule.registered
        .map((r) => r.session)
        .filter((s) => s && new Date(s.startTime) >= new Date())
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
        .slice(0, 4),
    [schedule.registered]
  );

  const recommended = expos
    .filter((e) => ["published", "ongoing"].includes(e.status) && !registeredExpoIds.has(e._id))
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
    .slice(0, 3);

  if (loading) return <PageLoader label="Preparing your dashboard…" />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`${greeting()}, ${user.name.split(" ")[0]} 👋`}
        subtitle="Here's what's happening with your expos and sessions."
        actions={
          <Link to="/app/expos">
            <Button size="sm">
              Browse expos <ArrowRight size={14} />
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={CalendarDays} label="My expos" value={registrations.expos.length} hint="Registered events" />
        <StatCard icon={Presentation} label="Sessions booked" value={schedule.registered.length} hint="Across all expos" tone="violet" />
        <StatCard icon={Bookmark} label="Bookmarks" value={schedule.bookmarked.length} hint="Saved for later" tone="amber" />
        <StatCard icon={Clock} label="Upcoming sessions" value={upcomingSessions.length} hint="Next on your agenda" tone="emerald" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Upcoming sessions */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Next on your schedule</h2>
              <p className="text-xs text-slate-500">Your booked sessions coming up</p>
            </div>
            <Link to="/app/schedule" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
              View all
            </Link>
          </div>

          {upcomingSessions.length ? (
            <div className="space-y-3">
              {upcomingSessions.map((s) => (
                <div
                  key={s._id}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5"
                >
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg bg-white text-center ring-1 ring-inset ring-slate-200">
                    <span className="text-[9px] font-bold uppercase text-indigo-600">
                      {new Date(s.startTime).toLocaleDateString("en-GB", { month: "short" })}
                    </span>
                    <span className="text-sm font-bold leading-none text-slate-900">
                      {new Date(s.startTime).getDate()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{s.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} /> {fmtTime(s.startTime)}
                      </span>
                      {s.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={11} /> {s.location}
                        </span>
                      )}
                      {s.expo?.title && (
                        <span className="inline-flex items-center gap-1">
                          <Sparkles size={11} /> {s.expo.title}
                        </span>
                      )}
                    </p>
                  </div>
                  <Badge tone="green">Booked</Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Presentation}
              title="No upcoming sessions"
              description="Browse an expo schedule and book sessions you like."
              action={
                <Link to="/app/expos">
                  <Button size="sm" variant="outline">
                    Explore sessions
                  </Button>
                </Link>
              }
            />
          )}
        </Card>

        {/* My expos */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">My expo registrations</h2>
              <p className="text-xs text-slate-500">Events you are attending</p>
            </div>
            <Ticket size={18} className="text-indigo-500" />
          </div>

          {registrations.expos.length ? (
            <div className="space-y-3">
              {registrations.expos.slice(0, 4).map(({ expo }) => (
                <Link
                  key={expo._id}
                  to={`/app/expos/${expo._id}`}
                  className="group flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition hover:border-indigo-200 hover:bg-indigo-50/40"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${gradientFor(expo.title)} text-white`}
                  >
                    <CalendarDays size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{expo.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {fmtRange(expo.startDate, expo.endDate)} · {expo.location}
                    </p>
                  </div>
                  <ArrowRight
                    size={15}
                    className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-500"
                  />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Ticket}
              title="Not registered yet"
              description="Register for an expo to see it here."
              action={
                <Link to="/app/expos">
                  <Button size="sm">Find an expo</Button>
                </Link>
              }
            />
          )}
        </Card>
      </div>

      {/* Recommended */}
      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Recommended for you</h2>
            <p className="text-sm text-slate-500">Upcoming expos you haven't registered for</p>
          </div>
          <Link to="/app/expos" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
            See all
          </Link>
        </div>
        {recommended.length ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {recommended.map((expo) => (
              <ExpoCard key={expo._id} expo={expo} to={`/app/expos/${expo._id}`} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Store}
            title="You're all caught up"
            description="You've registered for all currently published expos. New expos will appear here."
          />
        )}
      </div>
    </div>
  );
}
