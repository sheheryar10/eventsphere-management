import Session from "../models/Session.js";
import Expo from "../models/Expo.js";
import Registration from "../models/Registration.js";
import Bookmark from "../models/Bookmark.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { broadcastChange } from "../utils/notify.js";
import { syncExpoStatuses, canViewExpo, isExpoActive } from "../utils/expoStatus.js";

const regCounts = async (sessionIds) => {
  if (!sessionIds.length) return new Map();
  const rows = await Registration.aggregate([
    { $match: { type: "session", session: { $in: sessionIds } } },
    { $group: { _id: "$session", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
};

const validateSessionWindow = (expo, startTime, endTime) => {
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "Start time and end time must be valid dates";
  }
  if (end <= start) return "End time must be after start time";
  const expoStart = new Date(expo.startDate);
  expoStart.setHours(0, 0, 0, 0);
  const expoEnd = new Date(expo.endDate);
  expoEnd.setHours(23, 59, 59, 999);
  if (start < expoStart || end > expoEnd) {
    return "Session time must be within the expo start and end dates";
  }
  return null;
};

// @desc    List sessions of an expo with registration/bookmark flags
// @route   GET /api/expos/:expoId/sessions
export const getSessionsByExpo = asyncHandler(async (req, res) => {
  const expo = await Expo.findById(req.params.expoId).select("status");
  if (!expo || !canViewExpo(expo, req.user)) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const sessions = await Session.find({ expo: req.params.expoId }).sort({ startTime: 1 });
  const ids = sessions.map((s) => s._id);
  const countMap = await regCounts(ids);

  let myRegs = new Set();
  let myBookmarks = new Set();
  if (req.user) {
    const [regs, marks] = await Promise.all([
      Registration.find({ user: req.user._id, type: "session", session: { $in: ids } }).select("session"),
      Bookmark.find({ user: req.user._id, session: { $in: ids } }).select("session"),
    ]);
    myRegs = new Set(regs.map((r) => String(r.session)));
    myBookmarks = new Set(marks.map((r) => String(r.session)));
  }

  res.json(
    sessions.map((s) => {
      const registrations = countMap.get(String(s._id)) || 0;
      return {
        ...s.toObject(),
        registrations,
        isRegistered: myRegs.has(String(s._id)),
        isBookmarked: myBookmarks.has(String(s._id)),
        isFull: s.capacity > 0 && registrations >= s.capacity,
      };
    })
  );
});

// @desc    Create a session (admin)
// @route   POST /api/expos/:expoId/sessions
export const createSession = asyncHandler(async (req, res) => {
  const expo = await Expo.findById(req.params.expoId);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const { title, description, speaker, speakerTitle, topic, location, startTime, endTime, capacity } =
    req.body;
  if (!title || !startTime || !endTime) {
    res.status(400);
    throw new Error("Title, start time and end time are required");
  }
  const windowError = validateSessionWindow(expo, startTime, endTime);
  if (windowError) {
    res.status(400);
    throw new Error(windowError);
  }

  const session = await Session.create({
    expo: expo._id,
    title: String(title).trim(),
    description: description || "",
    speaker: speaker || "",
    speakerTitle: speakerTitle || "",
    topic: topic || "",
    location: location || "",
    startTime,
    endTime,
    capacity: Math.max(Math.floor(Number(capacity) || 0), 0),
  });

  broadcastChange(req, "sessions", { expoId: expo._id });
  res.status(201).json(session);
});

// @desc    Update a session (admin)
// @route   PUT /api/sessions/:id
export const updateSession = asyncHandler(async (req, res) => {
  const session = await Session.findById(req.params.id);
  if (!session) {
    res.status(404);
    throw new Error("Session not found");
  }
  const expo = await Expo.findById(session.expo);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const allowed = [
    "title",
    "description",
    "speaker",
    "speakerTitle",
    "topic",
    "location",
    "startTime",
    "endTime",
    "capacity",
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) session[key] = req.body[key];
  }
  const windowError = validateSessionWindow(expo, session.startTime, session.endTime);
  if (windowError) {
    res.status(400);
    throw new Error(windowError);
  }
  session.capacity = Math.max(Math.floor(Number(session.capacity) || 0), 0);
  if (session.capacity > 0 && session.capacity < session.registeredCount) {
    res.status(400);
    throw new Error(
      `Capacity cannot be lower than the ${session.registeredCount} attendees already registered`
    );
  }
  await session.save();

  broadcastChange(req, "sessions", { expoId: session.expo });
  res.json(session);
});

// @desc    Delete a session (admin)
// @route   DELETE /api/sessions/:id
export const deleteSession = asyncHandler(async (req, res) => {
  const session = await Session.findById(req.params.id);
  if (!session) {
    res.status(404);
    throw new Error("Session not found");
  }

  const expoId = session.expo;
  await Promise.all([
    Registration.deleteMany({ session: session._id }),
    Bookmark.deleteMany({ session: session._id }),
    session.deleteOne(),
  ]);

  broadcastChange(req, "sessions", { expoId });
  broadcastChange(req, "registrations", { expoId });
  res.json({ message: "Session deleted" });
});

// @desc    Attendee registers for a session (verified account, registered for expo, expo active)
// @route   POST /api/sessions/:id/register
export const registerSession = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const session = await Session.findById(req.params.id);
  if (!session) {
    res.status(404);
    throw new Error("Session not found");
  }

  const expo = await Expo.findById(session.expo);
  if (!expo || !isExpoActive(expo)) {
    res.status(400);
    throw new Error("Sessions can only be booked while the expo is published or ongoing");
  }

  if (new Date(session.endTime).getTime() < Date.now()) {
    res.status(400);
    throw new Error("This session has already ended and can no longer be booked");
  }

  const expoRegistration = await Registration.findOne({
    user: req.user._id,
    expo: session.expo,
    type: "expo",
  });
  if (!expoRegistration) {
    res.status(400);
    throw new Error("Please register for this expo before booking its sessions");
  }

  const existing = await Registration.findOne({
    user: req.user._id,
    session: session._id,
    type: "session",
  });
  if (existing) {
    return res.json({ message: "You are already registered for this session", registration: existing });
  }

  // Atomic capacity claim using the session.registeredCount counter
  if (session.capacity > 0) {
    const claimed = await Session.findOneAndUpdate(
      { _id: session._id, $expr: { $lt: ["$registeredCount", "$capacity"] } },
      { $inc: { registeredCount: 1 } },
      { new: true }
    );
    if (!claimed) {
      res.status(400);
      throw new Error("This session is full");
    }
  } else {
    await Session.updateOne({ _id: session._id }, { $inc: { registeredCount: 1 } });
  }

  let registration;
  try {
    registration = await Registration.create({
      user: req.user._id,
      expo: session.expo,
      session: session._id,
      type: "session",
    });
  } catch (err) {
    // Roll back the counter if the unique index stopped a duplicate registration
    await Session.updateOne(
      { _id: session._id, registeredCount: { $gt: 0 } },
      { $inc: { registeredCount: -1 } }
    );
    if (err.code === 11000) {
      return res.json({ message: "You are already registered for this session" });
    }
    throw err;
  }

  broadcastChange(req, "sessions", { expoId: session.expo });
  broadcastChange(req, "registrations", { expoId: session.expo });
  res.status(201).json({ message: "Registered for session", registration });
});

// @desc    Attendee unregisters from a session
// @route   DELETE /api/sessions/:id/register
export const unregisterSession = asyncHandler(async (req, res) => {
  const session = await Session.findById(req.params.id);
  if (!session) {
    res.status(404);
    throw new Error("Session not found");
  }

  const result = await Registration.deleteOne({
    user: req.user._id,
    session: session._id,
    type: "session",
  });
  if (result.deletedCount > 0) {
    await Session.updateOne(
      { _id: session._id, registeredCount: { $gt: 0 } },
      { $inc: { registeredCount: -1 } }
    );
  }

  broadcastChange(req, "sessions", { expoId: session.expo });
  broadcastChange(req, "registrations", { expoId: session.expo });
  res.json({ message: "Session registration cancelled" });
});

// @desc    Bookmark a session
// @route   POST /api/sessions/:id/bookmark
export const addBookmark = asyncHandler(async (req, res) => {
  const session = await Session.findById(req.params.id);
  if (!session) {
    res.status(404);
    throw new Error("Session not found");
  }

  await Bookmark.updateOne(
    { user: req.user._id, session: session._id },
    { $setOnInsert: { user: req.user._id, session: session._id } },
    { upsert: true }
  );

  broadcastChange(req, "sessions", { expoId: session.expo });
  res.status(201).json({ message: "Session bookmarked" });
});

// @desc    Remove a bookmark
// @route   DELETE /api/sessions/:id/bookmark
export const removeBookmark = asyncHandler(async (req, res) => {
  const session = await Session.findById(req.params.id).select("_id expo");
  await Bookmark.deleteOne({ user: req.user._id, session: req.params.id });
  if (session) broadcastChange(req, "sessions", { expoId: session.expo });
  res.json({ message: "Bookmark removed" });
});

// @desc    My schedule: registered sessions + bookmarked sessions
// @route   GET /api/sessions/mine
export const getMySchedule = asyncHandler(async (req, res) => {
  const [regs, marks] = await Promise.all([
    Registration.find({ user: req.user._id, type: "session" })
      .populate({ path: "session", populate: { path: "expo", select: "title location startDate endDate status" } })
      .populate("expo", "title location")
      .sort({ createdAt: -1 }),
    Bookmark.find({ user: req.user._id })
      .populate({ path: "session", populate: { path: "expo", select: "title location startDate endDate status" } })
      .sort({ createdAt: -1 }),
  ]);

  res.json({
    registered: regs.filter((r) => r.session),
    bookmarked: marks.filter((m) => m.session),
  });
});
