import Notification from "../models/Notification.js";

/**
 * Persist a notification for a user in MongoDB and push it to their live room.
 * Persistence means notifications survive refresh, logout, other devices and
 * offline periods (they are fetched again on the next login).
 */
export const notifyUser = async (req, userId, title, message, extra = {}) => {
  if (!userId) return null;
  let entry = null;

  try {
    const doc = await Notification.create({
      recipient: userId,
      title: title || "Notification",
      message: message || "",
      link: extra.link || "",
      type: ["info", "success", "warning", "error"].includes(extra.type) ? extra.type : "info",
    });
    entry = {
      id: String(doc._id),
      _id: doc._id,
      title: doc.title,
      message: doc.message,
      link: doc.link,
      type: doc.type,
      createdAt: doc.createdAt,
      read: false,
    };
  } catch (err) {
    console.error("[notify] Could not persist notification:", err.message);
  }

  const io = req.app.get("io");
  if (io) {
    io.to(`user:${userId}`).emit(
      "notification",
      entry || {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title: title || "Notification",
        message: message || "",
        link: extra.link || "",
        type: extra.type || "info",
        createdAt: new Date().toISOString(),
        read: false,
      }
    );
  }
  return entry;
};

export const broadcastChange = (req, scope, payload = {}) => {
  const io = req.app.get("io");
  if (!io) return;
  io.emit("data:changed", { scope, ...payload });
};

/** Emit a live event directly to one user's room. */
export const emitToUser = (req, userId, event, payload) => {
  const io = req.app.get("io");
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit(event, payload);
};

/** Emit a live event to everyone. */
export const emitToAll = (req, event, payload) => {
  const io = req.app.get("io");
  if (!io) return;
  io.emit(event, payload);
};
