import { Router } from "express";
import {
  getNotifications,
  markAllRead,
  markOneRead,
  deleteNotification,
  clearNotifications,
} from "../controllers/notificationController.js";
import { protect } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.get("/", getNotifications);
router.put("/read-all", markAllRead);
router.put("/:id/read", markOneRead);
router.delete("/:id", deleteNotification);
router.delete("/", clearNotifications);

export default router;
