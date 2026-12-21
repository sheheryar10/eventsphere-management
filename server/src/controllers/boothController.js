import mongoose from "mongoose";
import Booth from "../models/Booth.js";
import Expo from "../models/Expo.js";
import BoothView from "../models/BoothView.js";
import ExhibitorApplication from "../models/ExhibitorApplication.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { notifyUser, broadcastChange } from "../utils/notify.js";
import { syncExpoStatuses, canViewExpo, isExpoActive } from "../utils/expoStatus.js";

const sanitizeProducts = (arr) =>
  (Array.isArray(arr) ? arr : [])
    .map((p) => String(p).trim())
    .filter(Boolean)
    .slice(0, 30);

const sanitizeStaff = (arr) =>
  (Array.isArray(arr) ? arr : [])
    .filter((s) => s && (s.name || s.role))
    .map((s) => ({ name: String(s.name || "").trim().slice(0, 80), role: String(s.role || "").trim().slice(0, 80) }))
    .slice(0, 30);

// @desc    List booths of an expo (draft expos are hidden from non-admins)
// @route   GET /api/expos/:expoId/booths
export const getBoothsByExpo = asyncHandler(async (req, res) => {
  const expo = await Expo.findById(req.params.expoId).select("status");
  if (!expo || !canViewExpo(expo, req.user)) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const booths = await Booth.find({ expo: req.params.expoId })
    .populate("exhibitor", "name company.name company.logoUrl company.category")
    .sort({ y: 1, x: 1, number: 1 });
  res.json(booths);
});

// @desc    Create a single booth (admin)
// @route   POST /api/expos/:expoId/booths
export const createBooth = asyncHandler(async (req, res) => {
  const expo = await Expo.findById(req.params.expoId);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const { number, hall, size, price, x, y } = req.body;
  if (!number || !String(number).trim()) {
    res.status(400);
    throw new Error("Booth number is required");
  }

  const booth = await Booth.create({
    expo: expo._id,
    number: String(number).trim(),
    hall: hall || "Hall A",
    size: ["small", "medium", "large"].includes(size) ? size : "medium",
    price: Math.max(Number(price) || 0, 0),
    x: Math.max(Number(x) || 0, 0),
    y: Math.max(Number(y) || 0, 0),
  });

  broadcastChange(req, "booths", { expoId: expo._id });
  res.status(201).json(booth);
});

// @desc    Generate a grid of booths (floor plan)
// @route   POST /api/expos/:expoId/booths/generate
export const generateBooths = asyncHandler(async (req, res) => {
  const expo = await Expo.findById(req.params.expoId);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }

  const rows = Math.min(Math.max(parseInt(req.body.rows, 10) || 3, 1), 10);
  const cols = Math.min(Math.max(parseInt(req.body.cols, 10) || 4, 1), 10);
  const size = ["small", "medium", "large"].includes(req.body.size)
    ? req.body.size
    : "medium";
  const price = Math.max(Number(req.body.price) || 0, 0);
  const hall = String(req.body.hall || "Hall A").trim() || "Hall A";

  const existing = await Booth.countDocuments({ expo: expo._id });
  const usedNumbers = new Set(
    (await Booth.find({ expo: expo._id }).select("number")).map((b) => b.number)
  );
  // Use the trailing word of the hall name as prefix ("Hall A" -> "A")
  const trailing = hall.match(/([A-Za-z0-9]+)\s*$/) || [hall];
  const prefix = (trailing[0].replace(/[^A-Za-z0-9]/g, "").charAt(0) || "A").toUpperCase();

  const docs = [];
  let n = existing;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let number;
      do {
        n++;
        number = `${prefix}-${String(n).padStart(2, "0")}`;
      } while (usedNumbers.has(number));
      usedNumbers.add(number);
      docs.push({
        expo: expo._id,
        number,
        hall,
        size,
        price,
        x: c,
        y: r,
      });
    }
  }

  const booths = await Booth.insertMany(docs);
  broadcastChange(req, "booths", { expoId: expo._id });
  res.status(201).json({ message: `${booths.length} booths generated`, booths });
});

// @desc    Update a booth (admin)
// @route   PUT /api/booths/:id
export const updateBooth = asyncHandler(async (req, res) => {
  const booth = await Booth.findById(req.params.id);
  if (!booth) {
    res.status(404);
    throw new Error("Booth not found");
  }

  if (req.body.number !== undefined) {
    const num = String(req.body.number).trim();
    if (!num) {
      res.status(400);
      throw new Error("Booth number cannot be empty");
    }
    booth.number = num;
  }
  if (req.body.hall !== undefined) booth.hall = String(req.body.hall).trim() || booth.hall;
  if (req.body.size !== undefined && ["small", "medium", "large"].includes(req.body.size)) {
    booth.size = req.body.size;
  }
  if (req.body.price !== undefined) booth.price = Math.max(Number(req.body.price) || 0, 0);
  if (req.body.x !== undefined) booth.x = Math.max(Number(req.body.x) || 0, 0);
  if (req.body.y !== undefined) booth.y = Math.max(Number(req.body.y) || 0, 0);

  await booth.save();
  broadcastChange(req, "booths", { expoId: booth.expo });
  res.json(booth);
});

// @desc    Delete a booth (admin)
// @route   DELETE /api/booths/:id
export const deleteBooth = asyncHandler(async (req, res) => {
  const booth = await Booth.findById(req.params.id);
  if (!booth) {
    res.status(404);
    throw new Error("Booth not found");
  }

  await Promise.all([
    ExhibitorApplication.updateMany({ booth: booth._id }, { $set: { booth: null } }),
    BoothView.deleteMany({ booth: booth._id }),
  ]);
  const expoId = booth.expo;
  await booth.deleteOne();
  broadcastChange(req, "booths", { expoId });
  res.json({ message: "Booth deleted" });
});

// Release every other booth currently held by this exhibitor in the expo
const releaseExhibitorBooths = async (expoId, exhibitorId, exceptBoothId = null) => {
  const filter = { expo: expoId, exhibitor: exhibitorId };
  if (exceptBoothId) filter._id = { $ne: exceptBoothId };
  const held = await Booth.find(filter).select("_id");
  if (!held.length) return;
  const ids = held.map((b) => b._id);
  await Booth.updateMany(
    { _id: { $in: ids } },
    { $set: { exhibitor: null, status: "available" } }
  );
  await ExhibitorApplication.updateMany(
    { expo: expoId, exhibitor: exhibitorId, booth: { $in: ids } },
    { $set: { booth: null } }
  );
};

// @desc    Exhibitor reserves an available booth (atomic, approved application required)
// @route   POST /api/booths/:id/reserve
export const reserveBooth = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const booth = await Booth.findById(req.params.id);
  if (!booth) {
    res.status(404);
    throw new Error("Booth not found");
  }

  const expo = await Expo.findById(booth.expo);
  if (!expo || !isExpoActive(expo)) {
    res.status(400);
    throw new Error("Booths can only be reserved while the expo is published or ongoing");
  }

  const application = await ExhibitorApplication.findOne({
    expo: booth.expo,
    exhibitor: req.user._id,
    status: "approved",
  });
  if (!application) {
    res.status(403);
    throw new Error(
      "Your exhibitor application for this expo must be approved before selecting a booth"
    );
  }

  // Atomic claim: only succeeds if the booth is still free or already ours.
  if (booth.exhibitor && !booth.exhibitor.equals(req.user._id)) {
    res.status(409);
    throw new Error("This booth was just taken by another exhibitor. Please pick another one.");
  }

  const claimed = await Booth.findOneAndUpdate(
    {
      _id: booth._id,
      expo: booth.expo,
      $or: [{ exhibitor: null }, { exhibitor: req.user._id }],
    },
    { $set: { exhibitor: req.user._id, status: "reserved" } },
    { new: true }
  );
  if (!claimed) {
    res.status(409);
    throw new Error("This booth was just taken by another exhibitor. Please pick another one.");
  }

  await releaseExhibitorBooths(booth.expo, req.user._id, claimed._id);

  application.booth = claimed._id;
  await application.save();

  notifyUser(
    req,
    expo.organizer,
    "Booth reserved",
    `${req.user.name} reserved booth ${claimed.number} for ${expo.title}`,
    { link: `/app/expos/${expo._id}`, type: "info" }
  );
  broadcastChange(req, "booths", { expoId: claimed.expo });
  broadcastChange(req, "applications", { expoId: claimed.expo });
  res.json({ message: `Booth ${claimed.number} reserved successfully`, booth: claimed });
});

// @desc    Admin assigns a booth to an exhibitor
// @route   POST /api/booths/:id/assign
export const assignBooth = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const booth = await Booth.findById(req.params.id);
  if (!booth) {
    res.status(404);
    throw new Error("Booth not found");
  }
  const expo = await Expo.findById(booth.expo);
  if (!expo || !isExpoActive(expo)) {
    res.status(400);
    throw new Error("Booths can only be allocated while the expo is published or ongoing");
  }

  const { exhibitorId } = req.body;
  if (!exhibitorId || !mongoose.isValidObjectId(exhibitorId)) {
    res.status(400);
    throw new Error("A valid exhibitor is required");
  }

  const application = await ExhibitorApplication.findOne({
    expo: booth.expo,
    exhibitor: exhibitorId,
    status: "approved",
  });
  if (!application) {
    res.status(400);
    throw new Error("This exhibitor does not have an approved application for this expo");
  }

  if (booth.exhibitor && String(booth.exhibitor) !== String(exhibitorId)) {
    res.status(409);
    throw new Error("This booth is currently held by another exhibitor. Release it first.");
  }

  const claimed = await Booth.findOneAndUpdate(
    {
      _id: booth._id,
      expo: booth.expo,
      $or: [{ exhibitor: null }, { exhibitor: exhibitorId }],
    },
    { $set: { exhibitor: exhibitorId, status: "allocated" } },
    { new: true }
  );
  if (!claimed) {
    res.status(409);
    throw new Error("This booth was just taken by another exhibitor. Please pick another one.");
  }

  await releaseExhibitorBooths(booth.expo, exhibitorId, claimed._id);

  application.booth = claimed._id;
  await application.save();

  notifyUser(
    req,
    exhibitorId,
    "Booth allocated",
    `Booth ${claimed.number} has been allocated to your company by the organizer`,
    { link: "/app", type: "success" }
  );
  broadcastChange(req, "booths", { expoId: claimed.expo });
  broadcastChange(req, "applications", { expoId: claimed.expo });
  res.json({ message: `Booth ${claimed.number} allocated`, booth: claimed });
});

// @desc    Release a booth (admin, or the exhibitor holding it)
// @route   POST /api/booths/:id/release
export const releaseBooth = asyncHandler(async (req, res) => {
  const booth = await Booth.findById(req.params.id);
  if (!booth) {
    res.status(404);
    throw new Error("Booth not found");
  }

  const isAdmin = req.user.role === "admin";
  const isOwner = booth.exhibitor && booth.exhibitor.equals(req.user._id);
  if (!isAdmin && !isOwner) {
    res.status(403);
    throw new Error("You can only release your own booth");
  }
  if (!booth.exhibitor) {
    return res.json({ message: "Booth is already available", booth });
  }

  const previous = booth.exhibitor;
  const released = await Booth.findOneAndUpdate(
    { _id: booth._id, exhibitor: previous },
    { $set: { exhibitor: null, status: "available" } },
    { new: true }
  );
  if (!released) {
    res.status(409);
    throw new Error("Booth assignment changed. Please refresh and try again.");
  }

  await ExhibitorApplication.updateMany(
    { expo: booth.expo, exhibitor: previous, booth: booth._id },
    { $set: { booth: null } }
  );

  if (!previous.equals(req.user._id)) {
    notifyUser(
      req,
      previous,
      "Booth released",
      `Booth ${booth.number} has been released and is available again`,
      { link: "/app", type: "warning" }
    );
  }
  broadcastChange(req, "booths", { expoId: booth.expo });
  broadcastChange(req, "applications", { expoId: booth.expo });
  res.json({ message: "Booth released", booth: released });
});

// @desc    Update booth details (products, staff, description) - owner exhibitor or admin
// @route   PUT /api/booths/:id/details
export const updateBoothDetails = asyncHandler(async (req, res) => {
  const booth = await Booth.findById(req.params.id);
  if (!booth) {
    res.status(404);
    throw new Error("Booth not found");
  }

  const isAdmin = req.user.role === "admin";
  const isOwner = booth.exhibitor && booth.exhibitor.equals(req.user._id);
  if (!isAdmin && !isOwner) {
    res.status(403);
    throw new Error("You can only edit details of your own booth");
  }

  const { description, products, staff } = req.body;
  if (description !== undefined) booth.description = String(description).trim().slice(0, 2000);
  if (products !== undefined) booth.products = sanitizeProducts(products);
  if (staff !== undefined) booth.staff = sanitizeStaff(staff);

  await booth.save();
  broadcastChange(req, "booths", { expoId: booth.expo });
  res.json({ message: "Booth details updated", booth });
});

// @desc    Track a unique booth view (booth traffic analytics)
// @route   POST /api/booths/:id/view
export const trackBoothView = asyncHandler(async (req, res) => {
  const booth = await Booth.findById(req.params.id).select("_id expo");
  if (!booth) {
    res.status(404);
    throw new Error("Booth not found");
  }
  const result = await BoothView.updateOne(
    { booth: booth._id, user: req.user._id },
    { $setOnInsert: { booth: booth._id, user: req.user._id } },
    { upsert: true }
  );
  let counted = false;
  if (result.upsertedCount > 0) {
    await Booth.updateOne({ _id: booth._id }, { $inc: { views: 1 } });
    counted = true;
    broadcastChange(req, "booths", { expoId: booth.expo });
  }
  res.json({ ok: true, counted });
});
