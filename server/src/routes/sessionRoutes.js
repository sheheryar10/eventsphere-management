import { Router } from "express";
import {
  getMySchedule,
  updateSession,
  deleteSession,
  registerSession,
  unregisterSession,
  addBookmark,
  removeBookmark,
} from "../controllers/sessionController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.get("/mine", protect, getMySchedule);

router.put("/:id", protect, authorize("admin"), updateSession);
router.delete("/:id", protect, authorize("admin"), deleteSession);

router.post("/:id/register", protect, authorize("attendee"), registerSession);
router.delete("/:id/register", protect, authorize("attendee"), unregisterSession);

router.post("/:id/bookmark", protect, addBookmark);
router.delete("/:id/bookmark", protect, removeBookmark);

export default router;
