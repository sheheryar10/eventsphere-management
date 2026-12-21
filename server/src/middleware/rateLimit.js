import { rateLimit } from "express-rate-limit";

const jsonLimit = (message) => (req, res) => {
  res.status(429).json({ message });
};

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1500,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: jsonLimit("Too many requests. Please slow down and try again shortly."),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: jsonLimit("Too many account requests. Please try again in a few minutes."),
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: jsonLimit("Too many failed login attempts. Please try again in 15 minutes."),
});

export const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: jsonLimit("Too many requests. Please wait a few minutes before trying again."),
});
