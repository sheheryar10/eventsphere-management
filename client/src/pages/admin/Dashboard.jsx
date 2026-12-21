import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  Download,
  LayoutGrid,
  MessageCircleQuestion,
  Presentation,
  Store,
  TrendingUp,
  Users,
} from "lucide-react";
import api, { downloadFile, getErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import useRefresh from "../../hooks/useRefresh";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageLoader,
  ProgressBar,
  StatCard,
  cn,
} from "../../components/ui";
import { fmtRange } from "../../utils/format";

const chartTooltip = {
  contentStyle: {
    borderRadius: 12,
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 24px rgba(15,23,42,0.08)",
    fontSize: 12,
  },
};

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "1 year" },
];

export default function AdminDashboard() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rangeDays, setRangeDays] = useState(7);
  const [exporting, setExporting] = useState(false);

  const load = async (days = rangeDays, silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const { data: res } = await api.get(`/analytics/overview?days=${days}`);
      setData(res);
    } catch (err) {
      if (!silent) toast(getErrorMessage(err, "Could not load analytics"), "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setRefreshing(true);
    load(rangeDays);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeDays]);

  // Live refresh whenever anything that feeds the numbers changes.
  useRefresh(
    () => load(rangeDays, true),
    ["expos", "applications", "sessions", "booths", "users", "registrations", "feedback"]
  );

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadFile(
        `/analytics/export?days=${rangeDays}`,
        `eventsphere-analytics-${rangeDays}d.csv`
      );
      toast("Analytics CSV downloaded");
    } catch (err) {
      toast(getErrorMessage(err, "Could not export analytics"), "error");
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <PageLoader label="Crunching the numbers…" />;
  if (!data) return <EmptyState icon={ChartNoAxesColumn} title="Analytics unavailable" />;

  const { totals, registrationTrend, topSessions, expoPerformance } = data;
  const activeDays = data.range?.days || rangeDays;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Organizer dashboard"
        subtitle="A live overview of expos, exhibitors, attendees and performance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-xl bg-slate-100 p-1"
              role="group"
              aria-label="Analytics date range"
            >
              {RANGES.map((r) => (
                <button
                  key={r.days}
                  type="button"
                  onClick={() => setRangeDays(r.days)}
                  className={cn(
                    "cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                    rangeDays === r.days
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <Button size="sm" variant="outline" loading={exporting} onClick={exportCsv}>
              {!exporting && <Download size={14} />} Export CSV
            </Button>
            <Link to="/app/expos">
              <Button size="sm">
                Manage expos <ArrowRight size={14} />
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={CalendarDays}
          label="Total expos"
          value={totals.expos}
          hint={`${totals.registrations} attendee registrations`}
        />
        <StatCard
          icon={Building2}
          label="Exhibitors"
          value={totals.exhibitors}
          hint={`${totals.pendingApplications} pending applications`}
          tone="blue"
        />
        <StatCard
          icon={Users}
          label="Attendees"
          value={totals.attendees}
          hint={
            totals.unverifiedUsers
              ? `${totals.unverifiedUsers} account${totals.unverifiedUsers === 1 ? "" : "s"} awaiting email verification`
              : "All accounts verified"
          }
          tone="emerald"
        />
        <StatCard
          icon={LayoutGrid}
          label="Booth occupancy"
          value={`${totals.boothOccupancyRate}%`}
          hint={`${totals.occupiedBooths} of ${totals.booths} booths filled`}
          tone="violet"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Registration trend</h2>
              <p className="text-xs text-slate-500">
                All registrations over the last {activeDays} days
              </p>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition",
                refreshing
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-emerald-50 text-emerald-700"
              )}
            >
              <TrendingUp size={13} /> {refreshing ? "Updating…" : "Live"}
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={registrationTrend}
                margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="regGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={26}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip {...chartTooltip} />
                <Area
                  type="monotone"
                  dataKey="registrations"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  fill="url(#regGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Top sessions</h2>
              <p className="text-xs text-slate-500">Most registered sessions</p>
            </div>
            <Presentation size={18} className="text-indigo-500" />
          </div>
          {topSessions.length ? (
            <div className="space-y-4">
              {topSessions.map((s, i) => {
                const max = topSessions[0].registrations || 1;
                return (
                  <div key={s._id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {i + 1}. {s.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {s.speaker || "Speaker TBA"} · {s.expo}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-indigo-600">
                        {s.registrations}
                      </span>
                    </div>
                    <ProgressBar value={(s.registrations / max) * 100} className="mt-1.5" />
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No session registrations yet.</p>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link to="/app/feedback">
          <Card hover className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <MessageCircleQuestion size={20} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-900">Open feedback</p>
              <p className="text-xs text-slate-500">Suggestions and issues awaiting review</p>
            </div>
            <span className="text-2xl font-bold text-slate-900">{totals.openFeedback}</span>
          </Card>
        </Link>
        <Link to="/app/users">
          <Card hover className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Store size={20} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-900">Platform users</p>
              <p className="text-xs text-slate-500">
                Exhibitors and attendees
                {totals.unverifiedUsers ? ` · ${totals.unverifiedUsers} unverified` : ""}
              </p>
            </div>
            <span className="text-2xl font-bold text-slate-900">
              {totals.exhibitors + totals.attendees}
            </span>
          </Card>
        </Link>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Expo performance</h2>
            <p className="text-xs text-slate-500">
              Registrations, booth occupancy and booth traffic
            </p>
          </div>
          <Badge tone="slate">{expoPerformance.length} expos</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Expo</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Dates</th>
                <th className="px-5 py-3 text-right font-semibold">Registrations</th>
                <th className="px-5 py-3 text-right font-semibold">Exhibitors</th>
                <th className="px-5 py-3 font-semibold">Booths</th>
                <th className="px-5 py-3 text-right font-semibold">Booth views</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expoPerformance.map((e) => (
                <tr key={e._id} className="transition hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <Link
                      to={`/app/expos/${e._id}`}
                      className="font-medium text-slate-900 hover:text-indigo-600"
                    >
                      {e.title}
                    </Link>
                    <p className="text-[11px] text-slate-500">{e.location}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge status={e.status} />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">
                    {fmtRange(e.startDate, e.endDate)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold text-slate-800">
                    {e.registrations}
                  </td>
                  <td className="px-5 py-3.5 text-right text-slate-700">{e.exhibitors}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <ProgressBar
                        value={e.occupancyRate}
                        tone={
                          e.occupancyRate > 70
                            ? "emerald"
                            : e.occupancyRate > 40
                              ? "amber"
                              : "indigo"
                        }
                        className="w-20"
                      />
                      <span className="text-xs text-slate-500">
                        {e.occupied}/{e.booths} · {e.occupancyRate}%
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-right text-slate-700">{e.boothViews}</td>
                </tr>
              ))}
              {!expoPerformance.length && (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-slate-500">
                    No expos created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
