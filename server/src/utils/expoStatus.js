import Expo from "../models/Expo.js";

/**
 * Keep expo status in sync with real dates:
 *  - published + startDate <= now <= endDate  -> ongoing
 *  - published/ongoing + endDate < now        -> completed
 * Draft, cancelled and manually completed expos are left untouched.
 */
export const syncExpoStatuses = async () => {
  const now = new Date();
  await Promise.all([
    Expo.updateMany(
      { status: "published", startDate: { $lte: now }, endDate: { $gte: now } },
      { $set: { status: "ongoing" } }
    ),
    Expo.updateMany(
      { status: { $in: ["published", "ongoing"] }, endDate: { $lt: now } },
      { $set: { status: "completed" } }
    ),
  ]);
};

export const isExpoOpenForRegistration = (expo) =>
  Boolean(expo && ["published", "ongoing"].includes(expo.status) && expo.registrationOpen !== false);

export const isExpoOpenForApplications = (expo) =>
  Boolean(expo && ["published", "ongoing"].includes(expo.status) && expo.registrationOpen !== false);

export const isExpoActive = (expo) => Boolean(expo && ["published", "ongoing"].includes(expo.status));

/** Public visitors may only see non-draft expos; admins see everything. */
export const canViewExpo = (expo, user) =>
  Boolean(expo && (expo.status !== "draft" || user?.role === "admin"));
