import crypto from "crypto";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import { generateToken } from "../utils/generateToken.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
  sendWelcomeEmail,
} from "../utils/email.js";
import { broadcastChange } from "../utils/notify.js";
import { COOKIE_NAME } from "../middleware/auth.js";

const isProd = () => process.env.NODE_ENV === "production";
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
const newRawToken = () => crypto.randomBytes(32).toString("hex");
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

const cookieOptions = () => ({
  httpOnly: true,
  secure: isProd(),
  sameSite: isProd() ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
});

const setSessionCookie = (res, user) => {
  const token = generateToken(user._id);
  res.cookie(COOKIE_NAME, token, cookieOptions());
  return token;
};

/** Dev-only helper fields so the demo can show the real delivered email link. */
const devMailFields = (extra = {}) => (isProd() ? {} : extra);

// @desc    Register a new user (attendee or exhibitor) and send a verification email
// @route   POST /api/auth/register
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, companyName, companyCategory } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error("Name, email and password are required");
  }
  if (role === "admin") {
    res.status(403);
    throw new Error("Admin accounts cannot be self-registered");
  }
  if (!PASSWORD_RULE.test(password)) {
    res.status(400);
    throw new Error("Password must be at least 8 characters and include a letter and a number");
  }

  const finalRole = role === "exhibitor" ? "exhibitor" : "attendee";
  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    res.status(400);
    throw new Error(
      exists.isVerified
        ? "An account with this email already exists. Please log in instead."
        : "An account with this email already exists but is not verified. Use “Resend verification email” on the login page."
    );
  }

  const rawToken = newRawToken();
  const user = await User.create({
    name,
    email,
    password,
    role: finalRole,
    phone: phone || "",
    isVerified: false,
    verificationToken: hashToken(rawToken),
    verificationTokenExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
    verificationSentAt: new Date(),
    company:
      finalRole === "exhibitor"
        ? {
            name: companyName || name,
            category: companyCategory || "",
            description: "",
            logoUrl: "",
            website: "",
            products: [],
            staff: [],
          }
        : undefined,
  });

  const mail = await sendVerificationEmail(user, rawToken);

  res.status(201).json({
    message:
      "Account created. We sent a verification link to your email address — please verify it before logging in.",
    requiresVerification: true,
    email: user.email,
    emailSent: Boolean(mail.delivered),
    ...devMailFields({
      devVerifyUrl: mail.verificationUrl,
      devPreviewUrl: mail.previewUrl || null,
    }),
  });
});

// @desc    Verify email address using the token from the verification email
// @route   GET /api/auth/verify-email/:token
export const verifyEmail = asyncHandler(async (req, res) => {
  const hashed = hashToken(String(req.params.token || ""));
  const user = await User.findOne({
    verificationToken: hashed,
    verificationTokenExpiry: { $gt: new Date() },
  }).select("+verificationToken +verificationTokenExpiry");

  if (!user) {
    res.status(400);
    throw new Error(
      "This verification link is invalid or has expired. Request a new verification email."
    );
  }

  user.isVerified = true;
  user.verifiedAt = new Date();
  user.verificationToken = undefined;
  user.verificationTokenExpiry = undefined;
  await user.save({ validateBeforeSave: false });

  // A persisted welcome notification gives every new account a useful first tip.
  const tips = {
    exhibitor:
      "Tip: browse published expos and apply to exhibit. Once approved, reserve your booth from the expo floor plan.",
    attendee:
      "Tip: register for an expo to unlock session bookings, then bookmark sessions and message exhibitors you like.",
    admin: "Tip: create an expo, generate its floor plan and publish it when ready.",
  };
  await Notification.create({
    recipient: user._id,
    title: `Welcome to EventSphere, ${String(user.name || "there").split(" ")[0]}!`,
    message: tips[user.role] || tips.attendee,
    link: "/app/expos",
    type: "success",
  }).catch(() => {});

  // Start the session right away: verifying the email proves inbox ownership.
  setSessionCookie(res, user);

  sendWelcomeEmail(user).catch((err) =>
    console.error("[auth] welcome email failed:", err.message)
  );

  res.json({
    message: "Email verified successfully. Welcome aboard!",
    user: user.toPublic(),
  });
});

// @desc    Resend the verification email
// @route   POST /api/auth/resend-verification
export const resendVerification = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").toLowerCase().trim();
  const genericMessage =
    "If an unverified account exists for that email, we have sent a new verification link. It expires in 24 hours.";
  if (!email) {
    res.status(400);
    throw new Error("Email is required");
  }

  const user = await User.findOne({ email });
  if (!user || user.isVerified || user.isBlocked) {
    return res.json({ message: genericMessage });
  }

  // Basic anti-spam: don't send another email within 60 seconds
  if (user.verificationSentAt && Date.now() - user.verificationSentAt.getTime() < 60 * 1000) {
    return res.json({ message: genericMessage });
  }

  const rawToken = newRawToken();
  user.verificationToken = hashToken(rawToken);
  user.verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
  user.verificationSentAt = new Date();
  await user.save({ validateBeforeSave: false });

  const mail = await sendVerificationEmail(user, rawToken);

  res.json({
    message: genericMessage,
    ...devMailFields({
      devVerifyUrl: mail.verificationUrl,
      devPreviewUrl: mail.previewUrl || null,
    }),
  });
});

// @desc    Login user (only verified, active accounts)
// @route   POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400);
    throw new Error("Email and password are required");
  }

  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");
  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error("Invalid email or password");
  }

  if (user.isBlocked) {
    res.status(403);
    const err = new Error("Your account has been blocked by the organizer. Contact support.");
    err.code = "ACCOUNT_BLOCKED";
    throw err;
  }

  if (!user.isVerified) {
    res.status(403);
    const err = new Error(
      "Please verify your email address before logging in. Check your inbox for the verification link."
    );
    err.code = "EMAIL_NOT_VERIFIED";
    err.email = user.email;
    throw err;
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  setSessionCookie(res, user);
  res.json({ user: user.toPublic(), message: `Welcome back, ${user.name.split(" ")[0]}!` });
});

// @desc    Logout (clear the httpOnly auth cookie)
// @route   POST /api/auth/logout
export const logout = asyncHandler(async (req, res) => {
  res.clearCookie(COOKIE_NAME, { path: "/", httpOnly: true, sameSite: isProd() ? "none" : "lax", secure: isProd() });
  res.json({ message: "Logged out successfully" });
});

// @desc    Get current logged-in user
// @route   GET /api/auth/me
export const getMe = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toPublic() });
});

// @desc    Update profile (name, phone, company details)
// @route   PUT /api/auth/profile
export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  const { name, phone, company } = req.body;

  if (name !== undefined) user.name = String(name).trim() || user.name;
  if (phone !== undefined) user.phone = String(phone).trim();

  if (company && typeof company === "object") {
    const fields = ["name", "category", "description", "logoUrl", "website"];
    for (const f of fields) {
      if (company[f] !== undefined) user.company[f] = String(company[f]).trim();
    }
    if (Array.isArray(company.products)) {
      user.company.products = company.products
        .map((p) => String(p).trim())
        .filter(Boolean)
        .slice(0, 30);
    }
    if (Array.isArray(company.staff)) {
      user.company.staff = company.staff
        .filter((s) => s && (s.name || s.role))
        .map((s) => ({ name: String(s.name || "").trim(), role: String(s.role || "").trim() }))
        .slice(0, 30);
    }
  }

  await user.save();
  broadcastChange(req, "users", { userId: user._id });
  broadcastChange(req, "exhibitors", { userId: user._id });
  res.json({ user: user.toPublic(), message: "Profile updated successfully" });
});

// @desc    Change password while logged in
// @route   PUT /api/auth/password
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    res.status(400);
    throw new Error("Current and new password are required");
  }
  if (!PASSWORD_RULE.test(newPassword)) {
    res.status(400);
    throw new Error("New password must be at least 8 characters and include a letter and a number");
  }

  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.matchPassword(currentPassword))) {
    res.status(400);
    throw new Error("Current password is incorrect");
  }
  if (await user.matchPassword(newPassword)) {
    res.status(400);
    throw new Error("New password must be different from the current password");
  }
  user.password = newPassword;
  user.passwordChangedAt = new Date();
  await user.save();

  // Re-issue the session cookie so the current browser stays logged in.
  setSessionCookie(res, user);
  sendPasswordChangedEmail(user).catch((err) =>
    console.error("[auth] password change email failed:", err.message)
  );

  res.json({ message: "Password changed successfully" });
});

// @desc    Request password reset email
// @route   POST /api/auth/forgot-password
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) {
    res.status(400);
    throw new Error("Email is required");
  }

  const user = await User.findOne({ email: email.toLowerCase() });
  const genericMessage =
    "If an account exists with that email, a password reset link has been sent. Please check your inbox.";

  if (!user) return res.json({ message: genericMessage });

  const rawToken = newRawToken();
  user.resetToken = hashToken(rawToken);
  user.resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
  await user.save({ validateBeforeSave: false });

  const mail = await sendPasswordResetEmail(user, rawToken);

  res.json({
    message: genericMessage,
    emailSent: Boolean(mail.delivered),
    ...devMailFields({
      devResetUrl: mail.resetUrl,
      devPreviewUrl: mail.previewUrl || null,
    }),
  });
});

// @desc    Reset password using token from the reset email
// @route   PUT /api/auth/reset-password/:token
export const resetPassword = asyncHandler(async (req, res) => {
  const { password } = req.body;
  if (!password || !PASSWORD_RULE.test(password)) {
    res.status(400);
    throw new Error("Password must be at least 8 characters and include a letter and a number");
  }

  const user = await User.findOne({
    resetToken: hashToken(String(req.params.token || "")),
    resetTokenExpiry: { $gt: new Date() },
  }).select("+resetToken +resetTokenExpiry +password");

  if (!user) {
    res.status(400);
    throw new Error("Reset link is invalid or has expired. Please request a new one.");
  }

  user.password = password;
  user.passwordChangedAt = new Date();
  user.resetToken = undefined;
  user.resetTokenExpiry = undefined;
  // Clicking the emailed reset link also proves ownership of the email address.
  if (!user.isVerified) {
    user.isVerified = true;
    user.verifiedAt = new Date();
    user.verificationToken = undefined;
    user.verificationTokenExpiry = undefined;
  }
  await user.save();

  res.clearCookie(COOKIE_NAME, { path: "/", httpOnly: true, sameSite: isProd() ? "none" : "lax", secure: isProd() });
  sendPasswordChangedEmail(user).catch((err) =>
    console.error("[auth] password reset email failed:", err.message)
  );

  res.json({ message: "Password reset successful. You can now log in with your new password." });
});
