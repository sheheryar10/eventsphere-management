import fs from "fs";
import path from "path";
import { asyncHandler } from "../utils/asyncHandler.js";
import { UPLOAD_DIR } from "../middleware/upload.js";
import User from "../models/User.js";
import ExhibitorApplication from "../models/ExhibitorApplication.js";

// Who uploaded which file in this server process. Frontends often remove a file
// right after uploading it (before the form is saved), so we remember the owner
// here and also accept files already referenced by the caller's own records.
const uploadOwners = new Map();

const rememberOwner = (req, file) => {
  if (req.user?._id) uploadOwners.set(file.filename, String(req.user._id));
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

const fileResponse = (req, res, file) => {
  res.status(201).json({
    message: "File uploaded successfully",
    url: `${baseUrl(req)}/uploads/${file.filename}`,
    filename: file.filename,
    originalName: file.originalname,
    size: file.size,
    mimetype: file.mimetype,
  });
};

// @desc    Upload an image (expo cover, company logo)
// @route   POST /api/uploads/image  (multipart field: file)
export const uploadImageFile = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("No image file received. Use multipart/form-data with field “file”.");
  }
  rememberOwner(req, req.file);
  fileResponse(req, res, req.file);
});

// @desc    Upload a supporting document (exhibitor applications)
// @route   POST /api/uploads/document  (multipart field: file)
export const uploadDocumentFile = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error("No document received. Use multipart/form-data with field “file”.");
  }
  rememberOwner(req, req.file);
  fileResponse(req, res, req.file);
});

// @desc    Delete one of my uploaded files (by filename)
// @route   DELETE /api/uploads/:filename
export const deleteUploadedFile = asyncHandler(async (req, res) => {
  const name = path.basename(String(req.params.filename || ""));
  if (!/^(img|doc)_[A-Za-z0-9._-]+$/.test(name)) {
    res.status(400);
    throw new Error("Invalid file name");
  }
  if (!(await canDeleteUpload(req, name))) {
    res.status(403);
    throw new Error("You can only delete files you uploaded");
  }
  const target = path.join(UPLOAD_DIR, name);
  if (fs.existsSync(target)) fs.unlinkSync(target);
  uploadOwners.delete(name);
  res.json({ message: "File deleted" });
});
