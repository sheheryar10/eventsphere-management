import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { UPLOAD_DIR } from "../middleware/upload.js";

const BUCKET_NAME = "uploads";

/**
 * Where uploaded files are stored:
 *   - "disk"   -> server/uploads/ (default in development, or when UPLOAD_STORAGE=disk)
 *   - "gridfs" -> MongoDB GridFS   (default in production, or when UPLOAD_STORAGE=gridfs)
 *
 * GridFS is the production default so logos, cover images and application
 * documents survive restarts and redeploys on hosts without a persistent disk.
 * Set UPLOAD_STORAGE=disk when running on a server / VPS that keeps the uploads
 * folder permanently (or on a paid host with a mounted disk).
 */
export const uploadStorage = () => {
  const preferred = String(process.env.UPLOAD_STORAGE || "").toLowerCase();
  if (preferred === "gridfs") return "gridfs";
  if (preferred === "disk") return "disk";
  return process.env.NODE_ENV === "production" ? "gridfs" : "disk";
};

const bucket = () =>
  new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET_NAME });

export const saveStoredFile = async ({ buffer, filename, contentType, originalName, ownerId }) => {
  if (uploadStorage() === "disk") {
    await fs.promises.writeFile(path.join(UPLOAD_DIR, filename), buffer);
    return { filename, size: buffer.length };
  }

  await new Promise((resolve, reject) => {
    const stream = bucket().openUploadStream(filename, {
      metadata: {
        contentType: contentType || "application/octet-stream",
        originalName: originalName || filename,
        ownerId: ownerId ? String(ownerId) : null,
      },
    });
    stream.on("error", reject);
    stream.on("finish", resolve);
    stream.end(buffer);
  });
  return { filename, size: buffer.length };
};

export const deleteStoredFile = async (filename) => {
  if (uploadStorage() === "disk") {
    const target = path.join(UPLOAD_DIR, filename);
    if (fs.existsSync(target)) fs.unlinkSync(target);
    return;
  }
  const files = await bucket().find({ filename }).toArray();
  for (const file of files) await bucket().delete(file._id);
};

export const findStoredFile = async (filename) => {
  const files = await bucket().find({ filename }).limit(1).toArray();
  return files[0] || null;
};

export const openStoredFileStream = (id) => bucket().openDownloadStream(id);
