import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bookmark,
  BookmarkX,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Clock,
  Download,
  MapPin,
  Presentation,
  X,
} from "lucide-react";
import api, { getErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import useRefresh from "../../hooks/useRefresh";
import { downloadIcs, safeFileName, sessionToCalendarEvent } from "../../utils/calendar";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  PageLoader,
  Tabs,
} from "../../components/ui";
import { fmtDate, fmtTime } from "../../utils/format";

const SessionCard = ({ session, expo, action, badge }) => (
  <Card className="p-5">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-slate-900">{session.title}</h3>
          {badge}
        </div>
        {session.description && (
          <p className="mt-1 text-sm text-slate-600">{session.description}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={13} className="text-indigo-500" /> {fmtDate(session.startTime)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock size={13} className="text-indigo-500" /> {fmtTime(session.startTime)} –{" "}
            {fmtTime(session.endTime)}
          </span>
          {session.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={13} className="text-indigo-500" /> {session.location}
            </span>
          )}
          {session.speaker && (
            <span className="inline-flex items-center gap-1.5">
              <Presentation size={13} className="text-indigo-500" /> {session.speaker}
            </span>
          )}
        </div>
        {expo && (
          <Link
            to={`/app/expos/${expo._id}`}
            className="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            {expo.title} →
          </Link>
        )}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  </Card>
);

export default function MySchedule() {
  const { toast } = useToast();
  const [data, setData] = useState({ registered: [], bookmarked: [] });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("booked");
  const [busy, setBusy] = useState("");

  const load = async () => {
    try {
      const { data: res } = await api.get("/sessions/mine");
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useRefresh(load, ["sessions"]);

  const cancelBooking = async (sessionId) => {
    if (!window.confirm("Cancel this session booking?")) return;
    setBusy(sessionId);
    try {
      await api.delete(`/sessions/${sessionId}/register`);
      toast("Booking cancelled");
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not cancel booking"), "error");
    } finally {
      setBusy("");
    }
  };

  const removeBookmark = async (sessionId) => {
    setBusy(`bm-${sessionId}`);
    try {
      await api.delete(`/sessions/${sessionId}/bookmark`);
      toast("Bookmark removed");
      load();
    } catch (err) {
      toast(getErrorMessage(err, "Could not remove bookmark"), "error");
    } finally {
      setBusy("");
    }
  };

  const booked = data.registered
    .filter((r) => r.session)
    .sort((a, b) => new Date(a.session.startTime) - new Date(b.session.startTime));
  const bookmarked = data.bookmarked.filter((b) => b.session);
  const now = new Date();
  const upcomingCount = booked.filter((r) => new Date(r.session.startTime) >= now).length;

  const exportOne = (session, expo) => {
    downloadIcs(`${safeFileName(session.title)}.ics`, [sessionToCalendarEvent(session, expo)]);
    toast("Calendar file downloaded — open it to add the session");
  };

  const exportAll = () => {
    const events = booked
      .filter(({ session }) => new Date(session.startTime) >= now)
      .map(({ session, expo }) => sessionToCalendarEvent(session, expo));
    if (!events.length) {
      toast("No upcoming booked sessions to export", "info");
      return;
    }
    downloadIcs("eventsphere-my-schedule.ics", events);
    toast(`Exported ${events.length} session${events.length === 1 ? "" : "s"} to calendar`);
  };

  if (loading) return <PageLoader label="Loading your schedule…" />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="My schedule"
        subtitle={`You have ${upcomingCount} upcoming session${upcomingCount === 1 ? "" : "s"} booked.`}
        actions={
          <>
            {upcomingCount > 0 && (
              <Button size="sm" variant="soft" onClick={exportAll}>
                <Download size={14} /> Export all (.ics)
              </Button>
            )}
            <Link to="/app/expos">
              <Button size="sm" variant="outline">
                Find more sessions
              </Button>
            </Link>
          </>
        }
      />

      <Tabs
        tabs={[
          { id: "booked", label: "Booked sessions", icon: CalendarCheck, count: booked.length },
          { id: "bookmarked", label: "Bookmarks", icon: Bookmark, count: bookmarked.length },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "booked" && (
        <div className="space-y-3">
          {booked.length ? (
            booked.map(({ session, expo }) => {
              const upcoming = new Date(session.startTime) >= now;
              return (
                <SessionCard
                  key={session._id}
                  session={session}
                  expo={expo}
                  badge={
                    upcoming ? <Badge tone="green">Upcoming</Badge> : <Badge tone="slate">Past</Badge>
                  }
                  action={
                    <>
                      {upcoming && (
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() => exportOne(session, expo)}
                        >
                          <CalendarPlus size={13} /> Add to calendar
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busy === session._id}
                        onClick={() => cancelBooking(session._id)}
                      >
                        <X size={13} /> Cancel
                      </Button>
                    </>
                  }
                />
              );
            })
          ) : (
            <EmptyState
              icon={CalendarCheck}
              title="No booked sessions yet"
              description="Open an expo, browse its schedule and book the sessions you want to attend."
              action={
                <Link to="/app/expos">
                  <Button>Browse expos</Button>
                </Link>
              }
            />
          )}
        </div>
      )}

      {tab === "bookmarked" && (
        <div className="space-y-3">
          {bookmarked.length ? (
            bookmarked.map(({ session, expo }) => (
              <SessionCard
                key={session._id}
                session={session}
                expo={expo}
                badge={<Badge tone="violet">Bookmarked</Badge>}
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busy === `bm-${session._id}`}
                    onClick={() => removeBookmark(session._id)}
                  >
                    <BookmarkX size={13} /> Remove
                  </Button>
                }
              />
            ))
          ) : (
            <EmptyState
              icon={Bookmark}
              title="No bookmarks"
              description="Bookmark sessions you're interested in and they'll be saved here for later."
              action={
                <Link to="/app/expos">
                  <Button>Explore sessions</Button>
                </Link>
              }
            />
          )}
        </div>
      )}

      <p className="mt-6 flex items-center gap-1.5 text-xs text-slate-400">
        <CalendarPlus size={13} /> Add booked sessions to Google Calendar, Outlook or your phone
        calendar with the .ics download — every session includes a 30-minute reminder.
      </p>
    </div>
  );
}
