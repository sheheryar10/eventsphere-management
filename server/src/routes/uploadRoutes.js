import { Router } from "express";
import {
  uploadImageFile,
  uploadDocumentFile,
  deleteUploadedFile,
} from "../controllers/uploadController.js";
import { uploadImage, uploadDocument } from "../middleware/upload.js";
import { protect, authorize } from "../middleware/auth.js";

const router = Router();

router.use(protect);

router.post("/image", authorize("admin", "exhibitor"), uploadImage, uploadImageFile);
router.post(
  "/document",
  authorize("exhibitor", "admin"),
  uploadDocument,
  uploadDocumentFile
);
router.delete("/:filename", deleteUploadedFile);

export default router;
