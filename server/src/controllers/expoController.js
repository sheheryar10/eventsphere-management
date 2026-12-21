import Expo from "../models/Expo.js";
import Booth from "../models/Booth.js";
import Session from "../models/Session.js";
import Registration from "../models/Registration.js";
import Bookmark from "../models/Bookmark.js";
import ExhibitorApplication from "../models/ExhibitorApplication.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { broadcastChange } from "../utils/notify.js";
import { syncExpoStatuses, canViewExpo } from "../utils/expoStatus.js";

const escapeRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Single-round-trip stats for a list of expos (no N+1 queries). */
const statsForExpos = async (expoIds) => {
  if (!expoIds.length) return new Map();
  const [booths, exhibitors, registrations, sessions] = await Promise.all([
    Booth.aggregate([
      { $match: { expo: { $in: expoIds } } },
      { $group: { _id: "$expo", count: { $sum: 1 } } },
    ]),
    ExhibitorApplication.aggregate([
      { $match: { expo: { $in: expoIds }, status: "approved" } },
      { $group: { _id: "$expo", count: { $sum: 1 } } },
    ]),
    Registration.aggregate([
      { $match: { expo: { $in: expoIds }, type: "expo" } },
      { $group: { _id: "$expo", count: { $sum: 1 } } },
    ]),
    Session.aggregate([
      { $match: { expo: { $in: expoIds } } },
      { $group: { _id: "$expo", count: { $sum: 1 } } },
    ]),
  ]);
  const toMap = (rows) => new Map(rows.map((r) => [String(r._id), r.count]));
  const bMap = toMap(booths);
  const eMap = toMap(exhibitors);
  const rMap = toMap(registrations);
  const sMap = toMap(sessions);
  const result = new Map();
  for (const id of expoIds) {
    const key = String(id);
    result.set(key, {
      booths: bMap.get(key) || 0,
      exhibitors: eMap.get(key) || 0,
      registrations: rMap.get(key) || 0,
      sessions: sMap.get(key) || 0,
    });
  }
  return result;
};

export const expoStats = async (expoId) => {
  const map = await statsForExpos([expoId]);
  return map.get(String(expoId)) || { booths: 0, exhibitors: 0, registrations: 0, sessions: 0 };
};

// @desc    List expos (public sees non-draft; admin sees all). Optional ?page=&limit=
// @route   GET /api/expos
export const getExpos = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const { status, search, page, limit } = req.query;
  const filter = {};

  const isAdmin = req.user?.role === "admin";
  if (status && ["draft", "published", "ongoing", "completed", "cancelled"].includes(status)) {
    if (status === "draft" && !isAdmin) {
      // Drafts are private to organizers; never reveal them through a status filter.
      return res.json(
        page !== undefined || limit !== undefined
          ? { items: [], total: 0, page: 1, pages: 1, limit: 12 }
          : []
      );
    }
    filter.status = status;
  } else if (!isAdmin) {
    filter.status = { $ne: "draft" };
  }

  if (search) {
    const rx = new RegExp(escapeRx(search), "i");
    filter.$or = [{ title: rx }, { theme: rx }, { location: rx }, { description: rx }];
  }

  const query = Expo.find(filter)
    .populate("organizer", "name")
    .sort({ startDate: 1 });

  const paginated = page !== undefined || limit !== undefined;
  let total = 0;
  let currentPage = 1;
  let totalPages = 1;

  if (paginated) {
    currentPage = Math.max(parseInt(page, 10) || 1, 1);
    const perPage = Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50);
    [total] = await Promise.all([Expo.countDocuments(filter)]);
    totalPages = Math.max(Math.ceil(total / perPage), 1);
    query.skip((currentPage - 1) * perPage).limit(perPage);
  }

  const expos = await query;
  const statsMap = await statsForExpos(expos.map((e) => e._id));
  const data = expos.map((e) => ({
    ...e.toObject(),
    stats: statsMap.get(String(e._id)) || { booths: 0, exhibitors: 0, registrations: 0, sessions: 0 },
  }));

  if (paginated) {
    return res.json({
      items: data,
      total,
      page: currentPage,
      pages: totalPages,
      limit: Math.min(Math.max(parseInt(limit, 10) || 12, 1), 50),
    });
  }
  res.json(data);
});

// @desc    Get single expo with user-specific context
// @route   GET /api/expos/:id
export const getExpoById = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const expo = await Expo.findById(req.params.id).populate("organizer", "name");
  if (!expo || !canViewExpo(expo, req.user)) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const stats = await expoStats(expo._id);
  const payload = { ...expo.toObject(), stats };

  if (req.user) {
    payload.myRegistration = await Registration.findOne({
      user: req.user._id,
      expo: expo._id,
      type: "expo",
    });

    if (req.user.role === "exhibitor") {
      const application = await ExhibitorApplication.findOne({
        expo: expo._id,
        exhibitor: req.user._id,
      }).populate("booth");
      payload.myApplication = application;
    }
  }

  res.json(payload);
});

// @desc    Create expo (admin)
// @route   POST /api/expos
export const createExpo = asyncHandler(async (req, res) => {
  const { title, description, theme, location, startDate, endDate, coverImage, status } =
    req.body;

  if (!title || !location || !startDate || !endDate) {
    res.status(400);
    throw new Error("Title, location, start date and end date are required");
  }
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    res.status(400);
    throw new Error("Start date and end date must be valid dates");
  }
  if (end < start) {
    res.status(400);
    throw new Error("End date cannot be before start date");
  }
  if (status !== undefined && !["draft", "published", "ongoing", "completed", "cancelled"].includes(status)) {
    res.status(400);
    throw new Error("Invalid expo status");
  }

  const expo = await Expo.create({
    title: String(title).trim(),
    description: description || "",
    theme: theme || "",
    location: String(location).trim(),
    startDate: start,
    endDate: end,
    coverImage: coverImage || "",
    status: status || "draft",
    organizer: req.user._id,
  });

  await syncExpoStatuses();
  broadcastChange(req, "expos", { expoId: expo._id });
  const fresh = await Expo.findById(expo._id);
  res.status(201).json(fresh || expo);
});

// @desc    Update expo (admin)
// @route   PUT /api/expos/:id
export const updateExpo = asyncHandler(async (req, res) => {
  const expo = await Expo.findById(req.params.id);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const allowed = [
    "title",
    "description",
    "theme",
    "location",
    "startDate",
    "endDate",
    "coverImage",
    "status",
    "registrationOpen",
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) expo[key] = req.body[key];
  }
  if (!["draft", "published", "ongoing", "completed", "cancelled"].includes(expo.status)) {
    res.status(400);
    throw new Error("Invalid expo status");
  }
  if (new Date(expo.endDate) < new Date(expo.startDate)) {
    res.status(400);
    throw new Error("End date cannot be before start date");
  }
  expo.registrationOpen = Boolean(expo.registrationOpen);

  await expo.save();
  await syncExpoStatuses();
  const fresh = await Expo.findById(expo._id);
  broadcastChange(req, "expos", { expoId: expo._id });
  res.json(fresh || expo);
});

// @desc    Delete expo and all related data (admin)
// @route   DELETE /api/expos/:id
export const deleteExpo = asyncHandler(async (req, res) => {
  const expo = await Expo.findById(req.params.id);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const sessions = await Session.find({ expo: expo._id }).select("_id");
  const sessionIds = sessions.map((s) => s._id);
  await Promise.all([
    Booth.deleteMany({ expo: expo._id }),
    Session.deleteMany({ expo: expo._id }),
    ExhibitorApplication.deleteMany({ expo: expo._id }),
    Registration.deleteMany({ expo: expo._id }),
    sessionIds.length ? Bookmark.deleteMany({ session: { $in: sessionIds } }) : Promise.resolve(),
    expo.deleteOne(),
  ]);

  broadcastChange(req, "expos", { expoId: expo._id });
  res.json({ message: "Expo deleted successfully" });
});
