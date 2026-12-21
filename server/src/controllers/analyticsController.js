import Expo from "../models/Expo.js";
import User from "../models/User.js";
import Booth from "../models/Booth.js";
import Session from "../models/Session.js";
import Registration from "../models/Registration.js";
import ExhibitorApplication from "../models/ExhibitorApplication.js";
import Feedback from "../models/Feedback.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { syncExpoStatuses } from "../utils/expoStatus.js";

const ALLOWED_RANGES = [7, 30, 90, 365];
const DAY_MS = 24 * 60 * 60 * 1000;

const groupToMap = (rows) => new Map(rows.map((r) => [String(r._id), r]));
const round = (n) => Math.round(n * 100) / 100;

const buildOverview = async (daysParam) => {
  const rangeDays = ALLOWED_RANGES.includes(Number(daysParam)) ? Number(daysParam) : 7;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const days = [];
  for (let i = rangeDays - 1; i >= 0; i--) {
    days.push(new Date(today.getTime() - i * DAY_MS));
  }
  const rangeStart = days[0];

  const [
    expos,
    exhibitors,
    attendees,
    unverifiedUsers,
    totalRegistrations,
    booths,
    occupiedBooths,
    pendingApps,
    openFeedback,
    trendAgg,
    topAgg,
    expoList,
  ] = await Promise.all([
    Expo.countDocuments(),
    User.countDocuments({ role: "exhibitor" }),
    User.countDocuments({ role: "attendee" }),
    User.countDocuments({ isVerified: false }),
    Registration.countDocuments({ type: "expo" }),
    Booth.countDocuments(),
    Booth.countDocuments({ exhibitor: { $ne: null } }),
    ExhibitorApplication.countDocuments({ status: "pending" }),
    Feedback.countDocuments({ status: { $ne: "resolved" } }),
    Registration.aggregate([
      { $match: { createdAt: { $gte: rangeStart } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
    ]),
    Registration.aggregate([
      { $match: { type: "session", session: { $ne: null } } },
      { $group: { _id: "$session", registrations: { $sum: 1 } } },
      { $sort: { registrations: -1 } },
      { $limit: 5 },
    ]),
    Expo.find().sort({ startDate: -1 }).limit(12),
  ]);

  const trendMap = new Map(trendAgg.map((t) => [t._id, t.count]));
  const registrationTrend = days.map((d) => ({
    date: d.toISOString().slice(0, 10),
    label: d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    registrations: trendMap.get(d.toISOString().slice(0, 10)) || 0,
  }));

  const topSessionIds = topAgg.map((t) => t._id);
  const topSessionDocs = topSessionIds.length
    ? await Session.find({ _id: { $in: topSessionIds } }).populate("expo", "title")
    : [];
  const sessionMap = new Map(topSessionDocs.map((s) => [String(s._id), s]));
  const topSessions = topAgg
    .map((t) => {
      const s = sessionMap.get(String(t._id));
      if (!s) return null;
      return {
        _id: s._id,
        title: s.title,
        speaker: s.speaker,
        expo: s.expo?.title || "",
        registrations: t.registrations,
      };
    })
    .filter(Boolean);

  const expoIds = expoList.map((e) => e._id);
  const [boothAgg, regAgg, appAgg, sessionAgg] = expoIds.length
    ? await Promise.all([
        Booth.aggregate([
          { $match: { expo: { $in: expoIds } } },
          {
            $group: {
              _id: "$expo",
              booths: { $sum: 1 },
              occupied: { $sum: { $cond: [{ $ne: ["$exhibitor", null] }, 1, 0] } },
              views: { $sum: "$views" },
            },
          },
        ]),
        Registration.aggregate([
          { $match: { expo: { $in: expoIds }, type: "expo" } },
          { $group: { _id: "$expo", count: { $sum: 1 } } },
        ]),
        ExhibitorApplication.aggregate([
          { $match: { expo: { $in: expoIds }, status: "approved" } },
          { $group: { _id: "$expo", count: { $sum: 1 } } },
        ]),
        Session.aggregate([
          { $match: { expo: { $in: expoIds } } },
          { $group: { _id: "$expo", count: { $sum: 1 } } },
        ]),
      ])
    : [[], [], [], []];

  const boothMap = groupToMap(boothAgg);
  const regMap = groupToMap(regAgg);
  const appMap = groupToMap(appAgg);
  const sesMap = groupToMap(sessionAgg);

  const expoPerformance = expoList.map((e) => {
    const key = String(e._id);
    const b = boothMap.get(key) || { booths: 0, occupied: 0, views: 0 };
    return {
      _id: e._id,
      title: e.title,
      status: e.status,
      startDate: e.startDate,
      endDate: e.endDate,
      location: e.location,
      booths: b.booths,
      occupied: b.occupied,
      occupancyRate: b.booths ? Math.round((b.occupied / b.booths) * 100) : 0,
      registrations: regMap.get(key)?.count || 0,
      exhibitors: appMap.get(key)?.count || 0,
      sessions: sesMap.get(key)?.count || 0,
      boothViews: b.views || 0,
    };
  });

  return {
    totals: {
      expos,
      exhibitors,
      attendees,
      unverifiedUsers,
      registrations: totalRegistrations,
      booths,
      occupiedBooths,
      boothOccupancyRate: booths ? Math.round((occupiedBooths / booths) * 100) : 0,
      pendingApplications: pendingApps,
      openFeedback,
    },
    range: {
      days: rangeDays,
      from: days[0].toISOString(),
      to: days[days.length - 1].toISOString(),
    },
    registrationTrend,
    topSessions,
    expoPerformance,
  };
};

// @desc    Global analytics overview for admin dashboard (?days=7|30|90|365)
// @route   GET /api/analytics/overview
export const getOverview = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  res.json(await buildOverview(req.query.days));
});

// @desc    Download overview analytics as CSV
// @route   GET /api/analytics/export
export const exportOverviewCsv = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const data = await buildOverview(req.query.days);
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = [
    "Expo",
    "Status",
    "Start date",
    "End date",
    "Location",
    "Booths",
    "Occupied booths",
    "Occupancy %",
    "Registrations",
    "Approved exhibitors",
    "Sessions",
    "Booth views",
  ];
  const lines = [header.map(esc).join(",")];
  for (const row of data.expoPerformance) {
    lines.push(
      [
        row.title,
        row.status,
        row.startDate ? new Date(row.startDate).toISOString().slice(0, 10) : "",
        row.endDate ? new Date(row.endDate).toISOString().slice(0, 10) : "",
        row.location,
        row.booths,
        row.occupied,
        row.occupancyRate,
        row.registrations,
        row.exhibitors,
        row.sessions,
        row.boothViews,
      ]
        .map(esc)
        .join(",")
    );
  }
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="eventsphere-analytics-${stamp}.csv"`);
  res.send(lines.join("\r\n"));
});

// @desc    Analytics for one expo
// @route   GET /api/analytics/expo/:id
export const getExpoAnalytics = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const expo = await Expo.findById(req.params.id);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const sessions = await Session.find({ expo: expo._id }).sort({ startTime: 1 });
  const sessionIds = sessions.map((s) => s._id);
  const regAgg = sessionIds.length
    ? await Registration.aggregate([
        { $match: { type: "session", session: { $in: sessionIds } } },
        { $group: { _id: "$session", count: { $sum: 1 } } },
      ])
    : [];
  const regMap = new Map(regAgg.map((r) => [String(r._id), r.count]));

  const sessionStats = sessions.map((s) => {
    const registrations = regMap.get(String(s._id)) || s.registeredCount || 0;
    return {
      _id: s._id,
      title: s.title,
      speaker: s.speaker,
      startTime: s.startTime,
      location: s.location,
      capacity: s.capacity,
      registrations,
      fillRate: s.capacity > 0 ? Math.min(Math.round((registrations / s.capacity) * 100), 100) : null,
    };
  });

  const booths = await Booth.find({ expo: expo._id }).populate(
    "exhibitor",
    "name company.name"
  );

  const boothStats = {
    total: booths.length,
    available: booths.filter((b) => b.status === "available").length,
    reserved: booths.filter((b) => b.status === "reserved").length,
    allocated: booths.filter((b) => b.status === "allocated").length,
    occupied: booths.filter((b) => b.exhibitor).length,
    views: booths.reduce((sum, b) => sum + (b.views || 0), 0),
  };

  const boothTraffic = booths
    .filter((b) => b.exhibitor)
    .map((b) => ({
      _id: b._id,
      booth: b.number,
      hall: b.hall,
      exhibitor: b.exhibitor?.company?.name || b.exhibitor?.name || "—",
      views: b.views || 0,
      status: b.status,
    }))
    .sort((a, b) => b.views - a.views);

  const [registrations, pending, approved, rejected, feedbackCount] = await Promise.all([
    Registration.countDocuments({ expo: expo._id, type: "expo" }),
    ExhibitorApplication.countDocuments({ expo: expo._id, status: "pending" }),
    ExhibitorApplication.countDocuments({ expo: expo._id, status: "approved" }),
    ExhibitorApplication.countDocuments({ expo: expo._id, status: "rejected" }),
    Feedback.countDocuments({ expo: expo._id }),
  ]);

  res.json({
    expo: {
      _id: expo._id,
      title: expo.title,
      status: expo.status,
      startDate: expo.startDate,
      endDate: expo.endDate,
      location: expo.location,
      theme: expo.theme,
    },
    totals: {
      registrations,
      exhibitors: approved,
      approvedExhibitors: approved,
      pendingApplications: pending,
      rejectedApplications: rejected,
      sessions: sessions.length,
      feedback: feedbackCount,
      boothOccupancyRate: boothStats.total
        ? Math.round((boothStats.occupied / boothStats.total) * 100)
        : 0,
    },
    sessionStats,
    boothStats,
    boothTraffic,
  });
});

export { round };
