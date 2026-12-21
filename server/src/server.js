import "dotenv/config";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { Server } from "socket.io";
import { connectDB } from "./config/db.js";
import routes from "./routes/index.js";
import { notFound, errorHandler } from "./middleware/error.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { UPLOAD_DIR } from "./middleware/upload.js";
import { uploadStorage } from "./utils/fileStore.js";
import { serveUploadedFile } from "./controllers/uploadController.js";
import { COOKIE_NAME, verifyToken } from "./middleware/auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_FILE = path.resolve(__dirname, "./assets/logo.png");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const allowedOrigins = [
  ...new Set([
    CLIENT_URL,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
  ]),
];

if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));

// Brand logo (used as a hosted image in transactional emails sent through HTTPS APIs)
app.get("/api/branding/logo", (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.type("png");
  res.sendFile(LOGO_FILE);
});

app.get("/api/health", (req, res) =>
  res.json({
    status: "ok",
    service: "EventSphere Management API",
    time: new Date().toISOString(),
  })
);

// Public uploaded files (expo covers, company logos, application documents).
// GridFS in production (survives restarts without a persistent disk), local
// disk in development — or whichever UPLOAD_STORAGE selects.
app.get("/uploads/:filename", serveUploadedFile);
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d", fallthrough: true }));

app.use("/api", apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

// Real-time layer (Socket.IO): authenticated users join their personal room.
// Auth is read from the httpOnly cookie (sent automatically) or handshake.auth.token.
const io = new Server(server, {
  cors: { origin: allowedOrigins, credentials: true },
});

io.use((socket, next) => {
  let token = socket.handshake.auth?.token;
  if (!token) {
    const raw = socket.handshake.headers?.cookie || "";
    for (const part of raw.split(";")) {
      const idx = part.indexOf("=");
      if (idx === -1) continue;
      const key = part.slice(0, idx).trim();
      if (key === COOKIE_NAME) {
        try {
          token = decodeURIComponent(part.slice(idx + 1));
        } catch {
          token = part.slice(idx + 1);
        }
        break;
      }
    }
  }
  if (!token) return next(new Error("Unauthorized"));
  try {
    const decoded = verifyToken(token);
    socket.userId = decoded.id;
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.join(`user:${socket.userId}`);
});

app.set("io", io);

if (process.env.NODE_ENV === "production") {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === "dev_secret") {
    console.warn("[security] Set a strong JWT_SECRET in production!");
  }
  if (!process.env.SMTP_HOST && !process.env.BREVO_API_KEY) {
    console.warn(
      "[email] No email provider configured (set SMTP_HOST or BREVO_API_KEY) — verification/reset emails cannot be delivered in production."
    );
  }
}

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`EventSphere API running on http://localhost:${PORT} (uploads: ${uploadStorage()})`);
  });
});
