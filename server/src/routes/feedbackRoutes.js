import { Router } from "express";
import { createFeedback, getFeedback, updateFeedback } from "../controllers/feedbackController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.post("/", protect, createFeedback);
router.get("/", protect, getFeedback);
router.put("/:id", protect, authorize("admin"), updateFeedback);

export default router;
