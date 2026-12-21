import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const COOKIE_NAME = "es_token";
export const JWT_SECRET = () => process.env.JWT_SECRET || "dev_secret";

/** Read the auth token from the httpOnly cookie or an Authorization: Bearer header. */
export const extractToken = (req) => {
  const cookieToken = req.cookies?.[COOKIE_NAME];
  if (cookieToken) return cookieToken;
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) return header.slice(7).trim();
  return null;
};

export const verifyToken = (token) => jwt.verify(token, JWT_SECRET());

export const protect = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    res.status(401);
    throw new Error("Not authorized, please log in");
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    res.status(401);
    throw new Error("Session expired, please log in again");
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    res.status(401);
    throw new Error("User no longer exists");
  }
  if (user.isBlocked) {
    res.status(403);
    throw new Error("Your account has been blocked by the organizer");
  }
  // Invalidate tokens issued before the last password change.
  if (user.passwordChangedAt) {
    const issuedAt = decoded.iat ? new Date(decoded.iat * 1000) : null;
    if (issuedAt && issuedAt.getTime() < user.passwordChangedAt.getTime() - 1000) {
      res.status(401);
      throw new Error("Password was changed recently. Please log in again.");
    }
  }
  req.user = user;
  next();
});

export const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (token) {
    try {
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.id);
      req.user = user && !user.isBlocked ? user : null;
    } catch {
      req.user = null;
    }
  }
  next();
});

export const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403);
      return next(
        new Error(`Access denied: this action is not allowed for your role`)
      );
    }
    next();
  };
