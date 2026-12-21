import { Router } from "express";
import {
  updateBooth,
  deleteBooth,
  reserveBooth,
  assignBooth,
  releaseBooth,
  updateBoothDetails,
  trackBoothView,
} from "../controllers/boothController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.put("/:id", protect, authorize("admin"), updateBooth);
router.delete("/:id", protect, authorize("admin"), deleteBooth);
router.post("/:id/reserve", protect, authorize("exhibitor"), reserveBooth);
router.post("/:id/assign", protect, authorize("admin"), assignBooth);
router.post("/:id/release", protect, authorize("admin", "exhibitor"), releaseBooth);
router.put("/:id/details", protect, authorize("admin", "exhibitor"), updateBoothDetails);
router.post("/:id/view", protect, trackBoothView);

export default router;
