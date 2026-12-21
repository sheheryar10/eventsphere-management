import ExhibitorApplication from "../models/ExhibitorApplication.js";
import Expo from "../models/Expo.js";
import Booth from "../models/Booth.js";
import User from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { notifyUser, broadcastChange } from "../utils/notify.js";
import { syncExpoStatuses, isExpoOpenForApplications, isExpoActive } from "../utils/expoStatus.js";
import { renderEmail, sendMail, clientUrl, escapeHtml } from "../utils/email.js";

const isHttpUrl = (v) => /^https?:\/\/[^\s]+$/i.test(v);

// @desc    List applications (admin sees all, exhibitor sees own)
// @route   GET /api/applications
export const getApplications = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role !== "admin") {
    filter.exhibitor = req.user._id;
  } else if (req.query.expo) {
    filter.expo = req.query.expo;
  }
  if (req.query.status && ["pending", "approved", "rejected"].includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const applications = await ExhibitorApplication.find(filter)
    .populate("exhibitor", "name email phone isVerified company.name company.category company.logoUrl")
    .populate("expo", "title startDate endDate location status")
    .populate("booth", "number hall size status x y views description products staff")
    .sort({ createdAt: -1 });

  res.json(applications);
});

// @desc    Exhibitor applies to exhibit at an expo (with uploaded supporting documents)
// @route   POST /api/applications
export const createApplication = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const { expoId, companyName, description, productsServices, website, documents } =
    req.body;

  if (!expoId || !companyName || !String(companyName).trim()) {
    res.status(400);
    throw new Error("Expo and company name are required");
  }

  const expo = await Expo.findById(expoId);
  if (!expo) {
    res.status(404);
    throw new Error("Expo not found");
  }
  if (!isExpoOpenForApplications(expo)) {
    res.status(400);
    throw new Error(
      expo.registrationOpen === false
        ? "Applications are closed for this expo"
        : "Applications are only open for published or ongoing expos"
    );
  }

  if (website && !isHttpUrl(website)) {
    res.status(400);
    throw new Error("Website must be a valid http(s) URL");
  }

  const existing = await ExhibitorApplication.findOne({
    expo: expoId,
    exhibitor: req.user._id,
  });
  if (existing) {
    res.status(400);
    throw new Error("You have already applied to this expo");
  }

  const docs = Array.isArray(documents)
    ? documents
        .map((d) => String(d).trim())
        .filter((d) => d && (isHttpUrl(d) || d.startsWith("/uploads/")))
        .slice(0, 10)
    : [];

  const application = await ExhibitorApplication.create({
    expo: expoId,
    exhibitor: req.user._id,
    companyName: String(companyName).trim(),
    description: description || "",
    productsServices: productsServices || "",
    website: website || "",
    documents: docs,
  });

  if (expo.organizer) {
    notifyUser(
      req,
      expo.organizer,
      "New exhibitor application",
      `${application.companyName} (${req.user.name}) applied to exhibit at ${expo.title}`,
      { link: `/app/expos/${expo._id}`, type: "info" }
    );
  }
  broadcastChange(req, "applications", { expoId: expo._id });
  res.status(201).json(application);
});

const sendDecisionEmail = (application, exhibitor, expo, status, adminNote) => {
  if (!exhibitor?.email) return;
  const approved = status === "approved";
  const firstName = String(exhibitor.name || "there").split(" ")[0];
  const html = renderEmail({
    preheader: approved
      ? `Your application for ${expo.title} was approved.`
      : `Update on your application for ${expo.title}.`,
    eyebrow: "Exhibitor application",
    heading: approved ? "Your application was approved 🎉" : "Your application was not approved",
    intro: approved
      ? `Hi ${escapeHtml(firstName)}, great news! <strong>${escapeHtml(application.companyName)}</strong> has been approved to exhibit at <strong>${escapeHtml(expo.title)}</strong>. You can now open the expo floor plan and reserve your booth.`
      : `Hi ${escapeHtml(firstName)}, thank you for applying to exhibit at <strong>${escapeHtml(expo.title)}</strong>. After reviewing your application, the organizer has not approved it at this time.`,
    details: [
      { label: "Expo", value: expo.title },
      { label: "Company", value: application.companyName },
      { label: "Decision", value: approved ? "Approved" : "Not approved" },
      ...(adminNote ? [{ label: "Organizer note", value: adminNote }] : []),
    ],
    bullets: approved
      ? [
          "Open the expo workspace and choose an available booth on the floor plan.",
          "Complete your booth details: products, services and staff.",
          "Keep your company profile and logo up to date for attendees.",
        ]
      : [
          "You can still browse other published expos and apply there.",
          "If you have questions, message the organizer from your dashboard.",
        ],
    ctaLabel: approved ? "Reserve my booth" : "Open EventSphere",
    ctaUrl: approved ? `${clientUrl()}/app/expos/${expo._id}` : `${clientUrl()}/app`,
    accent: approved ? "#059669" : "#be123c",
    accentEnd: approved ? "#4f46e5" : "#f97316",
    note: adminNote && !approved ? undefined : "You can view this decision anytime in your dashboard.",
    recipientEmail: exhibitor.email,
  });
  sendMail({
    to: exhibitor.email,
    subject: approved
      ? `Application approved · ${expo.title}`
      : `Update on your application · ${expo.title}`,
    html,
    text: approved
      ? `Your application for ${expo.title} was approved. Reserve your booth: ${clientUrl()}/app/expos/${expo._id}`
      : `Your application for ${expo.title} was not approved.${adminNote ? ` Note: ${adminNote}` : ""}`,
  }).catch((err) => console.error("[applications] decision email failed:", err.message));
};

// @desc    Admin approves or rejects an application
// @route   PUT /api/applications/:id/status
export const updateApplicationStatus = asyncHandler(async (req, res) => {
  await syncExpoStatuses();
  const { status, adminNote } = req.body;
  if (!["approved", "rejected"].includes(status)) {
    res.status(400);
    throw new Error("Status must be approved or rejected");
  }

  const application = await ExhibitorApplication.findById(req.params.id)
    .populate("expo", "title organizer status")
    .populate("exhibitor", "name email");
  if (!application) {
    res.status(404);
    throw new Error("Application not found");
  }
  if (!application.expo) {
    res.status(404);
    throw new Error("Expo not found");
  }
  if (status === "approved" && !isExpoActive(application.expo)) {
    res.status(400);
    throw new Error("Applications can only be approved for published or ongoing expos");
  }

  application.status = status;
  application.adminNote = adminNote ? String(adminNote).trim() : "";
  application.reviewedAt = new Date();

  // If rejected while holding a booth, release the booth atomically
  if (status === "rejected" && application.booth) {
    await Booth.updateOne(
      { _id: application.booth, exhibitor: application.exhibitor._id },
      { $set: { exhibitor: null, status: "available" } }
    );
    application.booth = null;
  }

  await application.save();

  notifyUser(
    req,
    application.exhibitor._id,
    status === "approved" ? "Application approved" : "Application rejected",
    status === "approved"
      ? `Your application for ${application.expo.title} was approved. You can now select a booth.`
      : `Your application for ${application.expo.title} was not approved.${adminNote ? ` Note: ${adminNote}` : ""}`,
    { link: status === "approved" ? `/app/expos/${application.expo._id}` : "/app", type: status === "approved" ? "success" : "warning" }
  );
  sendDecisionEmail(
    application,
    application.exhibitor,
    application.expo,
    status,
    application.adminNote
  );

  broadcastChange(req, "applications", { expoId: application.expo._id });
  broadcastChange(req, "booths", { expoId: application.expo._id });
  broadcastChange(req, "expos", { expoId: application.expo._id });
  res.json({ message: `Application ${status}`, application });
});

// @desc    Exhibitor withdraws a pending/rejected application
// @route   DELETE /api/applications/:id
export const deleteApplication = asyncHandler(async (req, res) => {
  const application = await ExhibitorApplication.findById(req.params.id);
  if (!application) {
    res.status(404);
    throw new Error("Application not found");
  }
  if (!application.exhibitor.equals(req.user._id)) {
    res.status(403);
    throw new Error("You can only withdraw your own application");
  }
  if (application.status === "approved") {
    res.status(400);
    throw new Error("Approved applications cannot be withdrawn. Contact the organizer.");
  }

  const expoId = application.expo;
  await application.deleteOne();
  broadcastChange(req, "applications", { expoId });
  res.json({ message: "Application withdrawn" });
});
