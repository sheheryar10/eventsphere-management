import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = path.resolve(__dirname, "../../uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const IMAGE_TYPES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const DOCUMENT_TYPES = {
  ...IMAGE_TYPES,
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "text/plain": ".txt",
};

const makeStorage = (prefix) =>
  multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase().slice(0, 8);
      const safe = `${prefix}_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;
      cb(null, safe);
    },
  });

const makeFileFilter = (types, label) => (req, file, cb) => {
  if (types[file.mimetype]) return cb(null, true);
  const err = new Error(`Unsupported file type. Allowed: ${label}`);
  err.status = 400;
  cb(err);
};

const imageUploader = multer({
  storage: makeStorage("img"),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: makeFileFilter(IMAGE_TYPES, "JPG, PNG, WEBP or GIF images"),
});

const documentUploader = multer({
  storage: makeStorage("doc"),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: makeFileFilter(DOCUMENT_TYPES, "PDF, DOC, DOCX, TXT, JPG, PNG, WEBP or GIF"),
});

export const uploadImage = imageUploader.single("file");
export const uploadDocument = documentUploader.single("file");
