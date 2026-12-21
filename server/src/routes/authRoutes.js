import { Router } from "express";
import {
  register,
  verifyEmail,
  resendVerification,
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";
import { validateBody, registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, resendVerificationSchema, changePasswordSchema, profileSchema } from "../middleware/validate.js";
import { authLimiter, loginLimiter, sensitiveLimiter } from "../middleware/rateLimit.js";

const router = Router();

router.post("/register", authLimiter, validateBody(registerSchema), register);
router.post("/verify-email/:token", verifyEmail);
router.post("/resend-verification", sensitiveLimiter, validateBody(resendVerificationSchema), resendVerification);
router.post("/login", loginLimiter, validateBody(loginSchema), login);
router.post("/logout", logout);
router.post("/forgot-password", sensitiveLimiter, validateBody(forgotPasswordSchema), forgotPassword);
router.put("/reset-password/:token", sensitiveLimiter, validateBody(resetPasswordSchema), resetPassword);

router.get("/me", protect, getMe);
router.put("/profile", protect, validateBody(profileSchema), updateProfile);
router.put("/password", protect, validateBody(changePasswordSchema), changePassword);

export default router;
