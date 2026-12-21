import { Router } from "express";
import { getExhibitors, getExhibitorById } from "../controllers/exhibitorController.js";
import { optionalAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", optionalAuth, getExhibitors);
router.get("/:id", optionalAuth, getExhibitorById);

export default router;
