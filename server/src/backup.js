import "dotenv/config";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB } from "./config/db.js";

/**
 * Database backup & restore utility (JSON based).
 *
 *   npm run backup   -> exports every collection to ../database/eventsphere-backup/<collection>.json
 *   npm run restore  -> drops the collections and re-imports them from that folder
 *
 * Uses MongoDB Extended JSON so ObjectIds, Dates, etc. survive a round trip.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKUP_DIR = path.resolve(__dirname, "../../database/eventsphere-backup");
const COLLECTIONS = [
  "users",
  "expos",
  "booths",
  "exhibitorapplications",
  "sessions",
  "registrations",
  "bookmarks",
  "messages",
  "feedbacks",
  "notifications",
  "boothviews",
];
const EJSON = mongoose.mongo?.BSON?.EJSON;

const backup = async () => {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const db = mongoose.connection.db;
  const existing = (await db.listCollections().toArray()).map((c) => c.name);
  const summary = [];

  for (const name of COLLECTIONS) {
    if (!existing.includes(name)) continue;
    const docs = await db.collection(name).find({}).toArray();
    const json = EJSON ? EJSON.stringify(docs, { relaxed: false }) : JSON.stringify(docs);
    fs.writeFileSync(path.join(BACKUP_DIR, `${name}.json`), json, "utf8");
    summary.push(`${name}: ${docs.length} documents`);
  }

  fs.writeFileSync(
    path.join(BACKUP_DIR, "manifest.json"),
    JSON.stringify(
      {
        database: mongoose.connection.name,
        exportedAt: new Date().toISOString(),
        collections: summary,
      },
      null,
      2
    ),
    "utf8"
  );

  console.log(`Backup written to ${BACKUP_DIR}`);
  summary.forEach((line) => console.log("  - " + line));
};

const restore = async () => {
  if (!fs.existsSync(BACKUP_DIR)) {
    console.error("No backup folder found. Run `npm run backup` first.");
    process.exit(1);
  }
  const db = mongoose.connection.db;
  let total = 0;

  for (const name of COLLECTIONS) {
    const file = path.join(BACKUP_DIR, `${name}.json`);
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file, "utf8");
    const docs = EJSON ? EJSON.parse(raw, { relaxed: false }) : JSON.parse(raw);

    await db.collection(name).deleteMany({});
    if (docs.length) await db.collection(name).insertMany(docs);
    total += docs.length;
    console.log(`  - restored ${name}: ${docs.length} documents`);
  }

  console.log(`Restore complete (${total} documents) from ${BACKUP_DIR}`);
};

const run = async () => {
  await connectDB();
  try {
    if (process.argv.includes("--restore")) await restore();
    else await backup();
  } catch (err) {
    console.error("Backup/restore failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
