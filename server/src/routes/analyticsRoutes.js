import { Router } from "express";
import { getOverview, getExpoAnalytics, exportOverviewCsv } from "../controllers/analyticsController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect, authorize("admin"));

router.get("/overview", getOverview);
router.get("/export", exportOverviewCsv);
router.get("/expo/:id", getExpoAnalytics);

export default router;
