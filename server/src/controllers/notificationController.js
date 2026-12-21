import Notification from "../models/Notification.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// @desc    Get my notifications (persisted, newest first)
// @route   GET /api/notifications
export const getNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
  const [items, unread] = await Promise.all([
    Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ recipient: req.user._id, readAt: null }),
  ]);
  res.json({
    items: items.map((n) => ({
      id: String(n._id),
      _id: n._id,
      title: n.title,
      message: n.message,
      link: n.link,
      type: n.type,
      createdAt: n.createdAt,
      read: Boolean(n.readAt),
      readAt: n.readAt,
    })),
    unread,
  });
});

// @desc    Mark all notifications read
// @route   PUT /api/notifications/read-all
export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, readAt: null },
    { $set: { readAt: new Date() } }
  );
  res.json({ message: "All notifications marked as read", unread: 0 });
});

// @desc    Mark one notification read
// @route   PUT /api/notifications/:id/read
export const markOneRead = asyncHandler(async (req, res) => {
  const notif = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notif) {
    res.status(404);
    throw new Error("Notification not found");
  }
  const unread = await Notification.countDocuments({ recipient: req.user._id, readAt: null });
  res.json({ message: "Notification marked as read", unread });
});

// @desc    Delete one notification
// @route   DELETE /api/notifications/:id
export const deleteNotification = asyncHandler(async (req, res) => {
  const deleted = await Notification.findOneAndDelete({
    _id: req.params.id,
    recipient: req.user._id,
  });
  if (!deleted) {
    res.status(404);
    throw new Error("Notification not found");
  }
  res.json({ message: "Notification deleted" });
});

// @desc    Clear all my notifications
// @route   DELETE /api/notifications
export const clearNotifications = asyncHandler(async (req, res) => {
  await Notification.deleteMany({ recipient: req.user._id });
  res.json({ message: "Notifications cleared", unread: 0 });
});
