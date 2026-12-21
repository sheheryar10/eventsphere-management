import User from "../models/User.js";
import Expo from "../models/Expo.js";
import ExhibitorApplication from "../models/ExhibitorApplication.js";
import Booth from "../models/Booth.js";
import BoothView from "../models/BoothView.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { canViewExpo } from "../utils/expoStatus.js";

const escapeRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// @desc    Public exhibitor directory — only exhibitors approved for a visible expo
// @route   GET /api/exhibitors?expo=&search=&category=
export const getExhibitors = asyncHandler(async (req, res) => {
  const { expo, search, category } = req.query;

  let expoIds;
  if (expo) {
    const expoDoc = await Expo.findById(expo).select("status");
    if (!expoDoc || !canViewExpo(expoDoc, req.user)) {
      res.status(404);
      throw new Error("Expo not found");
    }
    expoIds = [expoDoc._id];
  } else {
    const visibleExpos = await Expo.find({ status: { $ne: "draft" } }).select("_id");
    expoIds = visibleExpos.map((e) => e._id);
  }

  const apps = await ExhibitorApplication.find({
    expo: { $in: expoIds },
    status: "approved",
  }).populate("booth", "number hall size status x y views");

  // Only exhibitors with an approved application for a visible expo are listed
  const appByExhibitor = new Map();
  for (const app of apps) {
    const key = String(app.exhibitor);
    if (!appByExhibitor.has(key)) appByExhibitor.set(key, app);
  }
  const approvedIds = [...appByExhibitor.keys()];
  if (!approvedIds.length) return res.json([]);

  const filter = { _id: { $in: approvedIds }, role: "exhibitor", isBlocked: { $ne: true } };

  if (search) {
    const rx = new RegExp(escapeRx(search), "i");
    filter.$or = [
      { name: rx },
      { "company.name": rx },
      { "company.description": rx },
      { "company.products": rx },
      { "company.category": rx },
    ];
  }
  if (category) {
    filter["company.category"] = new RegExp(`^${escapeRx(category)}$`, "i");
  }

  const exhibitors = await User.find(filter).sort({ "company.name": 1 });
  res.json(
    exhibitors.map((u) => {
      const app = appByExhibitor.get(String(u._id));
      return { ...u.toDirectory(), booth: app?.booth || null, expoId: app?.expo || null };
    })
  );
});

// @desc    Public exhibitor profile (contact details only for logged-in attendees/organizers)
// @route   GET /api/exhibitors/:id
export const getExhibitorById = asyncHandler(async (req, res) => {
  const exhibitor = await User.findOne({
    _id: req.params.id,
    role: "exhibitor",
    isBlocked: { $ne: true },
  });
  if (!exhibitor) {
    res.status(404);
    throw new Error("Exhibitor not found");
  }

  const applications = await ExhibitorApplication.find({
    exhibitor: exhibitor._id,
    status: "approved",
  })
    .populate("expo", "title startDate endDate location status theme")
    .populate("booth", "number hall size x y status views description products staff");

  // Draft expos and their booths must never leak through the public exhibitor profile
  const visibleApps = applications.filter((a) => a.expo && a.expo.status !== "draft");
  if (!visibleApps.length) {
    res.status(404);
    throw new Error("Exhibitor not found");
  }

  // Honest booth traffic analytics: one view per unique attendee, only when an
  // attendee actually opens the profile. Admins/exhibitors do not inflate it.
  if (req.user?.role === "attendee") {
    const target = visibleApps.find((a) => a.booth && a.expo.status === "ongoing")
      || visibleApps.find((a) => a.booth);
    if (target?.booth) {
      const result = await BoothView.updateOne(
        { booth: target.booth._id, user: req.user._id },
        { $setOnInsert: { booth: target.booth._id, user: req.user._id } },
        { upsert: true }
      );
      if (result.upsertedCount > 0) {
        await Booth.updateOne({ _id: target.booth._id }, { $inc: { views: 1 } });
        target.booth.views = (target.booth.views || 0) + 1;
      }
    }
  }

  const canSeeContact = ["attendee", "admin"].includes(req.user?.role);

  res.json({
    _id: exhibitor._id,
    name: exhibitor.name,
    role: exhibitor.role,
    company: exhibitor.company,
    createdAt: exhibitor.createdAt,
    ...(canSeeContact ? { email: exhibitor.email, phone: exhibitor.phone } : {}),
    contactVisible: canSeeContact,
    applications: visibleApps,
  });
});
