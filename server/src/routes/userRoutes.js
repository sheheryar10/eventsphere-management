import { Router } from "express";
import {
  getUsers,
  getDirectory,
  getPublicUser,
  updateUser,
  setUserBlocked,
  verifyUserByAdmin,
  deleteUser,
} from "../controllers/userController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.get("/directory", getDirectory);
router.get("/", authorize("admin"), getUsers);
router.get("/:id", getPublicUser);
router.put("/:id", authorize("admin"), updateUser);
router.patch("/:id/block", authorize("admin"), setUserBlocked);
router.patch("/:id/verify", authorize("admin"), verifyUserByAdmin);
router.delete("/:id", authorize("admin"), deleteUser);

export default router;
