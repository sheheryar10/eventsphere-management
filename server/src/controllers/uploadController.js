import crypto from "crypto";
import path from "path";
import { asyncHandler } from "../utils/asyncHandler.js";
import { imageExtension, documentExtension } from "../middleware/upload.js";
import {
  saveStoredFile,
  deleteStoredFile,
  findStoredFile,
  openStoredFileStream,
  uploadStorage,
} from "../utils/fileStore.js";
import User from "../models/User.js";
import ExhibitorApplication from "../models/ExhibitorApplication.js";

// Who uploaded which file in this server process. Frontends often remove a file
// right after uploading it (before the form is saved), so we remember the owner
// here and also accept files already referenced by the caller's own records.
const uploadOwners = new Map();

const SAFE_NAME = /^(img|doc)_[A-Za-z0-9._-]+$/;

const rememberOwner = (req, filename) => {
  if (req.user?._id) uploadOwners.set(filename, String(req.user._id));
};

const canDeleteUpload = async (req, filename) => {
  if (req.user.role === "admin") return true;
  const me = String(req.user._id);
  if (uploadOwners.get(filename) === me) return true;
  const suffix = `/uploads/${filename}`;
  const [user, ownApplication] = await Promise.all([
    User.findById(req.user._id).select("company.logoUrl"),
    ExhibitorApplication.exists({ exhibitor: req.user._id, documents: suffix }),
  ]);
  if (ownApplication) return true;
  return Boolean(user?.company?.logoUrl && String(user.company.logoUrl).endsWith(suffix));
};

const baseUrl = (req) => {
  if (process.env.SERVER_URL) return process.env.SERVER_URL.replace(/\/+$/, "");
  return `${req.protocol}://${req.get("host")}`;
};

const makeFilename = (prefix, mimetype) => {
  const ext = prefix === "img" ? imageExtension(mimetype) : documentExtension(mimetype);
  return `${prefix}_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;
};

const saveUpload = async (req, prefix) => {
  const filename = makeFilename(prefix, req.file.mimetype);
  await saveStoredFile({
    buffer: req.file.buffer,
    filename,
    contentType: req.file.mimetype,
    originalName: req.file.originalname,
    ownerId: req.user?._id,
  });
  rememberOwner(req, filename);
  return filename;
};

const fileResponse = (req, res, filename) => {
  res.status(201).json({
    message: "File uploaded successfully",
    url: `${baseUrl(req)}/uploads/${filename}`,
    filename,
    originalName: req.file.originalname,
    size: req.file.size,
    mimetype: req.file.mimetype,
  });
};

// @desc    Upload an image (expo cover, company logo)
// @route   POST /api/uploads/image  (multipart field: file)
export const uploadImageFile = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("No image file received. Use multipart/form-data with field “file”.");
  }
  const filename = await saveUpload(req, "img");
  fileResponse(req, res, filename);
});

// @desc    Upload a supporting document (exhibitor applications)
// @route   POST /api/uploads/document  (multipart field: file)
export const uploadDocumentFile = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("No document received. Use multipart/form-data with field “file”.");
  }
  const filename = await saveUpload(req, "doc");
  fileResponse(req, res, filename);
});

// @desc    Delete one of my uploaded files (by filename)
// @route   DELETE /api/uploads/:filename
export const deleteUploadedFile = asyncHandler(async (req, res) => {
  const name = path.basename(String(req.params.filename || ""));
  if (!SAFE_NAME.test(name)) {
    res.status(400);
    throw new Error("Invalid file name");
  }
  if (!(await canDeleteUpload(req, name))) {
    res.status(403);
    throw new Error("You can only delete files you uploaded");
  }
  await deleteStoredFile(name);
  uploadOwners.delete(name);
  res.json({ message: "File deleted" });
});

// @desc    Serve an uploaded file from GridFS (production default). In disk
//          mode the request falls through to express.static(server/uploads).
// @route   GET /uploads/:filename
export const serveUploadedFile = async (req, res, next) => {
  const name = path.basename(String(req.params.filename || ""));
  if (!SAFE_NAME.test(name) || uploadStorage() === "disk") return next();
  try {
    const file = await findStoredFile(name);
    if (!file) return next();
    res.setHeader("Content-Type", file.metadata?.contentType || "application/octet-stream");
    res.setHeader("Content-Length", String(file.length));
    res.setHeader("Cache-Control", "public, max-age=604800");
    const stream = openStoredFileStream(file._id);
    stream.on("error", (err) => {
      if (!res.headersSent) next(err);
      else res.destroy(err);
    });
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
};
