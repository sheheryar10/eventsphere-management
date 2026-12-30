import { Router } from "express";
import {
  getExpos,
  getExpoById,
  createExpo,
  updateExpo,
  deleteExpo,
} from "../controllers/expoController.js";
import {
  getBoothsByExpo,
  createBooth,
  generateBooths,
} from "../controllers/boothController.js";
import {
  getSessionsByExpo,
  createSession,
} from "../controllers/sessionController.js";
import {
  registerForExpo,
  cancelExpoRegistration,
} from "../controllers/registrationController.js";
import { protect, optionalAuth, authorize } from "../middleware/auth.js";

const router = Router();

router.get("/", optionalAuth, getExpos);
router.post("/", protect, authorize("admin"), createExpo);
router.get("/:id", optionalAuth, getExpoById);
router.put("/:id", protect, authorize("admin"), updateExpo);
router.delete("/:id", protect, authorize("admin"), deleteExpo);

// Nested resources
router.get("/:expoId/booths", optionalAuth, getBoothsByExpo);
router.post("/:expoId/booths", protect, authorize("admin"), createBooth);
router.post("/:expoId/booths/generate", protect, authorize("admin"), generateBooths);

router.get("/:expoId/sessions", optionalAuth, getSessionsByExpo);
router.post("/:expoId/sessions", protect, authorize("admin"), createSession);

// Attendee expo registration
router.post("/:id/register", protect, authorize("attendee"), registerForExpo);
router.delete("/:id/register", protect, authorize("attendee"), cancelExpoRegistration);

export default router;
