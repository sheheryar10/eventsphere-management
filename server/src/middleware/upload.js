import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(__dirname, "../../uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const IMAGE_TYPES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

export const DOCUMENT_TYPES = {
  ...IMAGE_TYPES,
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "text/plain": ".txt",
};

export const imageExtension = (mimetype) => IMAGE_TYPES[mimetype] || "";
export const documentExtension = (mimetype) => DOCUMENT_TYPES[mimetype] || "";

// Files are received in memory and then handed to utils/fileStore.js, which
// writes them to local disk in development (server/uploads/) or to MongoDB
// GridFS in production. GridFS keeps logos, covers and application documents
// available across restarts and redeploys on hosts without a persistent disk.
const makeFileFilter = (types, label) => (req, file, cb) => {
  if (types[file.mimetype]) return cb(null, true);
  const err = new Error(`Unsupported file type. Allowed: ${label}`);
  err.status = 400;
  cb(err);
};

const imageUploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: makeFileFilter(IMAGE_TYPES, "JPG, PNG, WEBP or GIF images"),
});

const documentUploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: makeFileFilter(DOCUMENT_TYPES, "PDF, DOC, DOCX, TXT, JPG, PNG, WEBP or GIF"),
});

export const uploadImage = imageUploader.single("file");
export const uploadDocument = documentUploader.single("file");
