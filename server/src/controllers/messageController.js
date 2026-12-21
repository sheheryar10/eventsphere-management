import mongoose from "mongoose";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { notifyUser, emitToUser } from "../utils/notify.js";

const userSummary = (u) => {
  if (!u) return null;
  return {
    _id: u._id,
    name: u.name,
    role: u.role,
    companyName: u.company?.name || "",
    logoUrl: u.company?.logoUrl || "",
  };
};

// @desc    Conversation list for current user (paginated, newest first)
// @route   GET /api/messages/conversations?page=&limit=
export const getConversations = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);

  const agg = await Message.aggregate([
    { $match: { $or: [{ sender: me }, { receiver: me }] } },
    {
      $addFields: {
        other: { $cond: [{ $eq: ["$sender", me] }, "$receiver", "$sender"] },
      },
    },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$other",
        lastMessage: {
          $first: {
            _id: "$_id",
            content: "$content",
            createdAt: "$createdAt",
            readAt: "$readAt",
            fromMe: { $eq: ["$sender", me] },
          },
        },
        unread: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ["$receiver", me] }, { $eq: ["$readAt", null] }] },
              1,
              0,
            ],
          },
        },
      },
    },
    { $sort: { "lastMessage.createdAt": -1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit + 1 },
  ]);

  const hasMore = agg.length > limit;
  const rows = agg.slice(0, limit);
  const userIds = rows.map((r) => r._id).filter(Boolean);
  const users = await User.find({ _id: { $in: userIds } }).select(
    "name role company.name company.logoUrl"
  );
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  const items = rows
    .map((r) => {
      const other = userMap.get(String(r._id));
      if (!other) return null;
      return {
        user: userSummary(other),
        lastMessage: {
          _id: r.lastMessage._id,
          content: r.lastMessage.content,
          createdAt: r.lastMessage.createdAt,
          fromMe: Boolean(r.lastMessage.fromMe),
          readAt: r.lastMessage.readAt,
        },
        unread: r.unread || 0,
      };
    })
    .filter(Boolean);

  if (req.query.page !== undefined) {
    const total = await Message.distinct("sender", { receiver: me }).then((s) =>
      Message.distinct("receiver", { sender: me }).then((r) => new Set([...s, ...r].map(String)).size)
    );
    return res.json({ items, page, pages: Math.max(Math.ceil(total / limit), 1), total, hasMore });
  }
  res.json(items);
});

// @desc    Messages with one user (marks them read + sends live read receipt)
// @route   GET /api/messages/:userId?before=&limit=
export const getMessagesWith = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.userId)) {
    res.status(400);
    throw new Error("Invalid user id");
  }
  const other = await User.findById(req.params.userId).select(
    "name role company.name company.logoUrl"
  );
  if (!other) {
    res.status(404);
    throw new Error("User not found");
  }

  const me = req.user._id;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 60, 1), 100);
  const readAt = new Date();

  const readResult = await Message.updateMany(
    { sender: other._id, receiver: me, readAt: null },
    { $set: { readAt } }
  );
  if (readResult.modifiedCount > 0) {
    emitToUser(req, other._id, "message:read", { by: String(me), readAt: readAt.toISOString() });
  }

  const filter = {
    $or: [
      { sender: me, receiver: other._id },
      { sender: other._id, receiver: me },
    ],
  };
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (!Number.isNaN(before.getTime())) filter.createdAt = { $lt: before };
  }

  const newestFirst = await Message.find(filter).sort({ createdAt: -1 }).limit(limit + 1);
  const hasMore = newestFirst.length > limit;
  const messages = newestFirst.slice(0, limit).reverse();

  res.json({
    user: userSummary(other),
    messages,
    hasMore,
    oldest: messages[0]?.createdAt || null,
  });
});

// @desc    Send a message
// @route   POST /api/messages
export const sendMessage = asyncHandler(async (req, res) => {
  const { to, content } = req.body;
  const text = String(content || "").trim();
  if (!to || !mongoose.isValidObjectId(to) || !text) {
    res.status(400);
    throw new Error("Recipient and message content are required");
  }
  if (text.length > 2000) {
    res.status(400);
    throw new Error("Message can be at most 2000 characters");
  }
  if (String(to) === String(req.user._id)) {
    res.status(400);
    throw new Error("You cannot message yourself");
  }

  const receiver = await User.findById(to).select("name role company.name company.logoUrl isBlocked");
  if (!receiver) {
    res.status(404);
    throw new Error("Recipient not found");
  }
  if (receiver.isBlocked) {
    res.status(400);
    throw new Error("This user's account is currently blocked");
  }

  const message = await Message.create({
    sender: req.user._id,
    receiver: receiver._id,
    content: text,
  });

  const payload = {
    ...message.toObject(),
    senderInfo: userSummary(req.user),
    receiverInfo: userSummary(receiver),
  };

  // Deliver to receiver AND all of the sender's open tabs
  emitToUser(req, receiver._id, "message:new", payload);
  emitToUser(req, req.user._id, "message:new", payload);

  notifyUser(
    req,
    receiver._id,
    "New message",
    `${req.user.name}: ${text.slice(0, 80)}`,
    { link: `/app/messages?to=${req.user._id}`, type: "info" }
  );

  res.status(201).json(payload);
});

// @desc    Unread message count
// @route   GET /api/messages/unread/count
export const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Message.countDocuments({ receiver: req.user._id, readAt: null });
  res.json({ count });
});
