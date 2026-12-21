import { Router } from "express";
import {
  getApplications,
  createApplication,
  updateApplicationStatus,
  deleteApplication,
} from "../controllers/applicationController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.get("/", protect, authorize("admin", "exhibitor"), getApplications);
router.post("/", protect, authorize("exhibitor"), createApplication);
router.put("/:id/status", protect, authorize("admin"), updateApplicationStatus);
router.delete("/:id", protect, authorize("exhibitor"), deleteApplication);

export default router;
