import mongoose from "mongoose";
import User from "../models/User.js";
import Booth from "../models/Booth.js";
import BoothView from "../models/BoothView.js";
import ExhibitorApplication from "../models/ExhibitorApplication.js";
import Registration from "../models/Registration.js";
import Bookmark from "../models/Bookmark.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import Feedback from "../models/Feedback.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { notifyUser, broadcastChange } from "../utils/notify.js";

const escapeRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// @desc    List users (admin). Supports ?page=&limit=&role=&search=&verified=
// @route   GET /api/users
export const getUsers = asyncHandler(async (req, res) => {
  const { role, search, verified, page, limit } = req.query;
  const filter = {};
  if (role && ["admin", "exhibitor", "attendee"].includes(role)) filter.role = role;
  if (verified === "true") filter.isVerified = true;
  if (verified === "false") filter.isVerified = false;
  if (req.query.blocked === "true") filter.isBlocked = true;
  if (search) {
    const rx = new RegExp(escapeRx(search), "i");
    filter.$or = [{ name: rx }, { email: rx }, { "company.name": rx }];
  }

  const paginated = page !== undefined || limit !== undefined;
  if (!paginated) {
    const users = await User.find(filter).sort({ createdAt: -1 }).limit(500);
    return res.json(users.map((u) => u.toPublic()));
  }

  const currentPage = Math.max(parseInt(page, 10) || 1, 1);
  const perPage = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * perPage)
      .limit(perPage),
    User.countDocuments(filter),
  ]);
  res.json({
    items: users.map((u) => u.toPublic()),
    total,
    page: currentPage,
    pages: Math.max(Math.ceil(total / perPage), 1),
    limit: perPage,
  });
});

// @desc    Directory of people I can start a chat with (any logged-in user)
// @route   GET /api/users/directory?search=&role=
export const getDirectory = asyncHandler(async (req, res) => {
  const { search, role } = req.query;
  const filter = {
    _id: { $ne: req.user._id },
    isBlocked: { $ne: true },
    isVerified: true,
  };
  if (role && ["admin", "exhibitor", "attendee"].includes(role)) filter.role = role;
  if (search) {
    const rx = new RegExp(escapeRx(search), "i");
    filter.$or = [{ name: rx }, { "company.name": rx }, { email: rx }];
  }
  const users = await User.find(filter).sort({ name: 1 }).limit(40);
  res.json(
    users.map((u) => ({
      _id: u._id,
      name: u.name,
      role: u.role,
      companyName: u.company?.name || "",
      logoUrl: u.company?.logoUrl || "",
    }))
  );
});

// @desc    Basic public info of any user (for chat header)
// @route   GET /api/users/:id
export const getPublicUser = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400);
    throw new Error("Invalid user id");
  }
  const u = await User.findById(req.params.id).select("name role company.name company.logoUrl");
  if (!u) {
    res.status(404);
    throw new Error("User not found");
  }
  res.json({
    _id: u._id,
    name: u.name,
    role: u.role,
    companyName: u.company?.name || "",
    logoUrl: u.company?.logoUrl || "",
  });
});

// @desc    Admin edits a user's basic info
// @route   PUT /api/users/:id
export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  const { name, phone, companyName } = req.body;
  if (name !== undefined) {
    const n = String(name).trim();
    if (n.length < 2 || n.length > 80) {
      res.status(400);
      throw new Error("Name must be between 2 and 80 characters");
    }
    user.name = n;
  }
  if (phone !== undefined) user.phone = String(phone).trim().slice(0, 30);
  if (companyName !== undefined) user.company.name = String(companyName).trim().slice(0, 120);
  await user.save();
  broadcastChange(req, "users", { userId: user._id });
  res.json({ message: "User updated", user: user.toPublic() });
});

// @desc    Admin blocks or unblocks a user
// @route   PATCH /api/users/:id/block
export const setUserBlocked = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  if (user.role === "admin") {
    res.status(400);
    throw new Error("Organizer accounts cannot be blocked");
  }
  if (String(user._id) === String(req.user._id)) {
    res.status(400);
    throw new Error("You cannot block your own account");
  }
  const blocked = Boolean(req.body.blocked);
  if (user.isBlocked === blocked) {
    return res.json({ message: `User is already ${blocked ? "blocked" : "active"}`, user: user.toPublic() });
  }
  user.isBlocked = blocked;
  await user.save();
  notifyUser(
    req,
    user._id,
    blocked ? "Account blocked" : "Account reinstated",
    blocked
      ? "Your account has been blocked by the organizer. You will not be able to log in until it is reinstated."
      : "Your account has been reinstated. You can log in and continue using EventSphere.",
    { link: "/login", type: blocked ? "error" : "success" }
  );
  broadcastChange(req, "users", { userId: user._id });
  res.json({ message: blocked ? "User blocked" : "User unblocked", user: user.toPublic() });
});

// @desc    Admin manually verifies an unverified account (support fallback)
// @route   PATCH /api/users/:id/verify
export const verifyUserByAdmin = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("+verificationToken +verificationTokenExpiry");
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  if (user.isVerified) {
    return res.json({ message: "User is already verified", user: user.toPublic() });
  }
  user.isVerified = true;
  user.verifiedAt = new Date();
  user.verificationToken = undefined;
  user.verificationTokenExpiry = undefined;
  await user.save({ validateBeforeSave: false });
  notifyUser(
    req,
    user._id,
    "Email verified",
    "The organizer has verified your account. You can now log in.",
    { link: "/login", type: "success" }
  );
  broadcastChange(req, "users", { userId: user._id });
  res.json({ message: "User verified", user: user.toPublic() });
});

// @desc    Admin deletes a user and cleans up their data
// @route   DELETE /api/users/:id
export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  if (user.role === "admin") {
    res.status(400);
    throw new Error("Organizer accounts cannot be deleted from the users list");
  }
  if (String(user._id) === String(req.user._id)) {
    res.status(400);
    throw new Error("You cannot delete your own account");
  }

  const heldBooths = await Booth.find({ exhibitor: user._id }).select("_id");
  const boothIds = heldBooths.map((b) => b._id);
  await Promise.all([
    ExhibitorApplication.deleteMany({ exhibitor: user._id }),
    Booth.updateMany(
      { _id: { $in: boothIds } },
      { $set: { exhibitor: null, status: "available" } }
    ),
    BoothView.deleteMany({ user: user._id }),
    Registration.deleteMany({ user: user._id }),
    Bookmark.deleteMany({ user: user._id }),
    Message.deleteMany({ $or: [{ sender: user._id }, { receiver: user._id }] }),
    Notification.deleteMany({ recipient: user._id }),
    Feedback.deleteMany({ user: user._id }),
    user.deleteOne(),
  ]);

  broadcastChange(req, "users", { userId: user._id });
  broadcastChange(req, "booths");
  broadcastChange(req, "applications");
  broadcastChange(req, "expos");
  res.json({ message: "User deleted successfully" });
});
