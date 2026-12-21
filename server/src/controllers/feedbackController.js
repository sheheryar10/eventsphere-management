import mongoose from "mongoose";
import Feedback from "../models/Feedback.js";
import User from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { notifyUser, broadcastChange } from "../utils/notify.js";

// @desc    Submit feedback / report an issue
// @route   POST /api/feedback
export const createFeedback = asyncHandler(async (req, res) => {
  const { type, subject, message, expo } = req.body;
  if (!subject || !String(subject).trim() || !message || !String(message).trim()) {
    res.status(400);
    throw new Error("Subject and message are required");
  }
  if (expo && !mongoose.isValidObjectId(expo)) {
    res.status(400);
    throw new Error("Invalid expo reference");
  }

  const feedback = await Feedback.create({
    user: req.user._id,
    expo: expo || null,
    type: ["suggestion", "issue", "question"].includes(type) ? type : "suggestion",
    subject: String(subject).trim().slice(0, 150),
    message: String(message).trim().slice(0, 2000),
  });

  // Let organizers know a new feedback item arrived
  const admins = await User.find({ role: "admin", isBlocked: { $ne: true } }).select("_id");
  for (const admin of admins) {
    notifyUser(
      req,
      admin._id,
      type === "issue" ? "New issue reported" : "New feedback received",
      `${req.user.name}: ${feedback.subject}`,
      { link: "/app/feedback", type: type === "issue" ? "warning" : "info" }
    );
  }

  broadcastChange(req, "feedback", { feedbackId: feedback._id, expoId: feedback.expo });
  res.status(201).json(feedback);
});

// @desc    List feedback (admin: all, user: own). Supports optional ?page=&limit=
// @route   GET /api/feedback
export const getFeedback = asyncHandler(async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { user: req.user._id };
  if (req.query.status && ["open", "in-progress", "resolved"].includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const query = Feedback.find(filter)
    .populate("user", "name email role")
    .populate("expo", "title")
    .sort({ createdAt: -1 });

  if (req.query.page !== undefined || req.query.limit !== undefined) {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const [items, total] = await Promise.all([
      query.skip((page - 1) * limit).limit(limit),
      Feedback.countDocuments(filter),
    ]);
    return res.json({ items, total, page, pages: Math.max(Math.ceil(total / limit), 1), limit });
  }

  const items = await query;
  res.json(items);
});

// @desc    Admin updates feedback status / replies
// @route   PUT /api/feedback/:id
export const updateFeedback = asyncHandler(async (req, res) => {
  const feedback = await Feedback.findById(req.params.id).populate("user", "name");
  if (!feedback) {
    res.status(404);
    throw new Error("Feedback not found");
  }

  const { status, adminReply } = req.body;
  if (status && !["open", "in-progress", "resolved"].includes(status)) {
    res.status(400);
    throw new Error("Invalid feedback status");
  }

  const previousReply = feedback.adminReply;
  if (status) feedback.status = status;
  if (adminReply !== undefined) feedback.adminReply = String(adminReply).trim().slice(0, 2000);
  await feedback.save();

  if (feedback.user) {
    if (status === "resolved") {
      notifyUser(
        req,
        feedback.user._id,
        "Feedback resolved",
        `Your feedback "${feedback.subject}" has been resolved.${feedback.adminReply ? ` Reply: ${feedback.adminReply}` : ""}`,
        { link: "/app/feedback", type: "success" }
      );
    } else if (feedback.adminReply && feedback.adminReply !== previousReply) {
      notifyUser(
        req,
        feedback.user._id,
        "Organizer replied to your feedback",
        `Re: "${feedback.subject}" — ${feedback.adminReply}`,
        { link: "/app/feedback", type: "info" }
      );
    }
  }

  broadcastChange(req, "feedback", { feedbackId: feedback._id, expoId: feedback.expo });
  res.json(feedback);
});
