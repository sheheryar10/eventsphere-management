import { Router } from "express";
import authRoutes from "./authRoutes.js";
import expoRoutes from "./expoRoutes.js";
import boothRoutes from "./boothRoutes.js";
import applicationRoutes from "./applicationRoutes.js";
import sessionRoutes from "./sessionRoutes.js";
import registrationRoutes from "./registrationRoutes.js";
import exhibitorRoutes from "./exhibitorRoutes.js";
import messageRoutes from "./messageRoutes.js";
import feedbackRoutes from "./feedbackRoutes.js";
import analyticsRoutes from "./analyticsRoutes.js";
import userRoutes from "./userRoutes.js";
import notificationRoutes from "./notificationRoutes.js";
import uploadRoutes from "./uploadRoutes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/expos", expoRoutes);
router.use("/booths", boothRoutes);
router.use("/applications", applicationRoutes);
router.use("/sessions", sessionRoutes);
router.use("/registrations", registrationRoutes);
router.use("/exhibitors", exhibitorRoutes);
router.use("/messages", messageRoutes);
router.use("/feedback", feedbackRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/users", userRoutes);
router.use("/notifications", notificationRoutes);
router.use("/uploads", uploadRoutes);

export default router;
