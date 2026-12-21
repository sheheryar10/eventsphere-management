import Expo from "../models/Expo.js";
import Registration from "../models/Registration.js";
import Session from "../models/Session.js";
import Bookmark from "../models/Bookmark.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { broadcastChange } from "../utils/notify.js";
import { syncExpoStatuses, isExpoOpenForRegistration } from "../utils/expoStatus.js";

// @desc    Attendee registers for an expo
// @route   POST /api/expos/:id/register
export const registerForExpo = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const expo = await Expo.findById(req.params.id);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }
  if (!isExpoOpenForRegistration(expo)) {
    res.status(400);
    throw new Error(
      expo.registrationOpen === false
        ? "Registration for this expo is closed"
        : "Registration is only open for published or ongoing expos"
    );
  }

  const existing = await Registration.findOne({
    user: req.user._id,
    expo: expo._id,
    type: "expo",
  });
  if (existing) {
    return res.json({ message: "You are already registered for this expo", registration: existing });
  }

  let registration;
  try {
    registration = await Registration.create({
      user: req.user._id,
      expo: expo._id,
      type: "expo",
    });
  } catch (err) {
    if (err.code === 11000) {
      registration = await Registration.findOne({
        user: req.user._id,
        expo: expo._id,
        type: "expo",
      });
      return res.json({ message: "You are already registered for this expo", registration });
    }
    throw err;
  }

  broadcastChange(req, "registrations", { expoId: expo._id });
  broadcastChange(req, "expos", { expoId: expo._id });
  res.status(201).json({ message: "Registered for expo successfully", registration });
});

// @desc    Attendee cancels expo registration (and its session registrations)
// @route   DELETE /api/expos/:id/register
export const cancelExpoRegistration = asyncHandler(async (req, res) => {
  const expoId = req.params.id;
  const expo = await Expo.findById(expoId).select("_id");
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }
  const sessionRegs = await Registration.find({
    user: req.user._id,
    expo: expoId,
    type: "session",
  }).select("session");

  await Promise.all([
    Registration.deleteMany({ user: req.user._id, expo: expoId }),
    sessionRegs.length
      ? Bookmark.deleteMany({
          user: req.user._id,
          session: { $in: sessionRegs.map((r) => r.session) },
        })
      : Promise.resolve(),
    // Keep every session's live capacity counter in sync with real registrations
    ...sessionRegs.map((r) =>
      Session.updateOne(
        { _id: r.session, registeredCount: { $gt: 0 } },
        { $inc: { registeredCount: -1 } }
      )
    ),
  ]);

  broadcastChange(req, "registrations", { expoId });
  broadcastChange(req, "expos", { expoId });
  broadcastChange(req, "sessions", { expoId });
  res.json({ message: "Registration cancelled" });
});

// @desc    My expo and session registrations
// @route   GET /api/registrations/mine
export const getMyRegistrations = asyncHandler(async (req, res) => {
  const [expos, sessions] = await Promise.all([
    Registration.find({ user: req.user._id, type: "expo" })
      .populate("expo", "title theme location startDate endDate status coverImage")
      .sort({ createdAt: -1 }),
    Registration.find({ user: req.user._id, type: "session" })
      .populate("session", "title speaker startTime endTime location topic")
      .populate("expo", "title location")
      .sort({ createdAt: -1 }),
  ]);

  res.json({
    expos: expos.filter((r) => r.expo),
    sessions: sessions.filter((r) => r.session),
  });
});
