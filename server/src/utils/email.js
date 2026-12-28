import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

/**
 * EventSphere transactional email service.
 *
 * Delivery options (first match wins):
 * 1. BREVO_API_KEY set -> Brevo transactional HTTP API over HTTPS (port 443).
 *    Use this on hosts that block outbound SMTP ports (e.g. Render free web
 *    services). The sender in MAIL_FROM must be a verified sender in Brevo.
 * 2. SMTP_HOST + SMTP_USER + SMTP_PASS set -> Nodemailer SMTP
 *    (Gmail app password, Brevo SMTP, SendGrid SMTP, Zoho, etc.) + MAIL_FROM.
 * 3. Development without either -> Ethereal test inbox + local outbox copy.
 *    server/emails-outbox/ always gets the rendered HTML in development.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, "../assets/logo.png");
const OUTBOX_DIR = path.resolve(__dirname, "../../emails-outbox");

export const companyName = () => process.env.MAIL_COMPANY_NAME || "EventSphere Management";
export const clientUrl = () => (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/+$/, "");
// Hash-based route URL (works on any static host without SPA rewrite rules).
export const appLink = (path = "/") => {
  const clean = String(path || "/").replace(/^#/, "");
  return `${clientUrl()}/#${clean.startsWith("/") ? clean : `/${clean}`}`;
};
const mailFrom = () =>
  process.env.MAIL_FROM || `"${companyName()}" <no-reply@eventsphere.com>`;
const isDev = () => process.env.NODE_ENV !== "production";

export const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const hasSmtpConfig = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const hasBrevoConfig = () => Boolean(process.env.BREVO_API_KEY);

// Public backend URL used for assets referenced inside emails (the logo image
// sent through HTTPS email APIs, which do not support inline cid attachments).
const serverBaseUrl = () =>
  String(process.env.SERVER_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/+$/, "");
const hostedLogoUrl = () => (serverBaseUrl() ? `${serverBaseUrl()}/api/branding/logo` : "");

// Parses MAIL_FROM into { name, email } (understands `"Name" <email>` and plain emails).
const parseFrom = () => {
  const raw = String(mailFrom()).trim();
  const match = raw.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
  if (match) return { name: (match[1] || "").trim() || companyName(), email: match[2].trim() };
  return { name: companyName(), email: raw };
};

let cachedTransporter = null;
let cachedMode = null;
let transportResolved = false;

const resolveTransporter = async () => {
  if (transportResolved) return { transporter: cachedTransporter, mode: cachedMode };
  transportResolved = true;

  if (hasBrevoConfig()) {
    cachedTransporter = null;
    cachedMode = "brevo";
    return { transporter: cachedTransporter, mode: cachedMode };
  }

  if (hasSmtpConfig()) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure:
        String(process.env.SMTP_SECURE) === "true" || Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
    });
    cachedMode = "smtp";
    return { transporter: cachedTransporter, mode: cachedMode };
  }

  if (isDev()) {
    try {
      const testAccount = await nodemailer.createTestAccount();
      cachedTransporter = nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: { user: testAccount.user, pass: testAccount.pass },
        connectionTimeout: 6000,
        greetingTimeout: 6000,
        socketTimeout: 9000,
      });
      cachedMode = "ethereal";
      console.log(`[email] Dev mailer using Ethereal inbox: ${testAccount.user}`);
      return { transporter: cachedTransporter, mode: cachedMode };
    } catch (err) {
      console.warn(`[email] Ethereal unavailable (${err.message}); using local outbox only`);
    }
  }

  cachedTransporter = null;
  cachedMode = "outbox";
  return { transporter: null, mode: "outbox" };
};

export const emailBranding = () => ({
  appName: companyName(),
  clientUrl: clientUrl(),
});

/* ------------------------------------------------------------------ */
/* Branded responsive HTML template                                    */
/* ------------------------------------------------------------------ */

export const renderEmail = ({
  preheader = "",
  eyebrow = "",
  heading = "",
  intro = "",
  details = [], // [{ label, value }]
  bullets = [],
  ctaLabel = "",
  ctaUrl = "",
  fallbackText = "",
  note = "",
  recipientEmail = "",
  accent = "#4f46e5",
  accentEnd = "#d946ef",
  hasLogo = fs.existsSync(LOGO_PATH),
}) => {
  const brand = escapeHtml(companyName());
  const year = new Date().getFullYear();
  const detailsHtml = details.length
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0 6px;border:1px solid #e2e8f0;border-radius:12px;border-collapse:separate;overflow:hidden;">
        ${details
          .map(
            (d, i) => `<tr>
              <td style="padding:10px 14px;font-size:12px;color:#64748b;width:38%;${i ? "border-top:1px solid #eef2f7;" : ""}">${escapeHtml(d.label)}</td>
              <td style="padding:10px 14px;font-size:13px;color:#0f172a;font-weight:600;${i ? "border-top:1px solid #eef2f7;" : ""}">${escapeHtml(d.value)}</td>
            </tr>`
          )
          .join("")}
      </table>`
    : "";
  const bulletsHtml = bullets.length
    ? `<ul style="margin:18px 0 0;padding:0 0 0 20px;color:#475569;font-size:14px;line-height:1.7;">
        ${bullets.map((b) => `<li style="margin-bottom:6px;">${escapeHtml(b)}</li>`).join("")}
      </ul>`
    : "";
  const ctaHtml = ctaLabel && ctaUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:26px 0 8px;">
        <tr>
          <td style="border-radius:12px;background:${accent};background-image:linear-gradient(135deg,${accent},${accentEnd});">
            <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:14px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;letter-spacing:.2px;">${escapeHtml(ctaLabel)}</a>
          </td>
        </tr>
      </table>`
    : "";
  const fallbackHtml = ctaUrl
    ? `<p style="margin:16px 0 0;font-size:12px;line-height:1.7;color:#64748b;">
        ${escapeHtml(fallbackText || "If the button does not work, copy and paste this link into your browser:")}<br/>
        <a href="${escapeHtml(ctaUrl)}" style="color:${accent};word-break:break-all;">${escapeHtml(ctaUrl)}</a>
      </p>`
    : "";
  const noteHtml = note
    ? `<p style="margin:18px 0 0;padding:12px 14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">${escapeHtml(note)}</p>`
    : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 18px 45px rgba(15,23,42,.08);">
            <tr>
              <td style="padding:26px 34px;background:${accent};background-image:linear-gradient(135deg,${accent} 0%,#7c3aed 55%,${accentEnd} 100%);">
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="vertical-align:middle;">
                      ${
                        hasLogo
                          ? `<img src="cid:eventsphere-logo" width="46" height="46" alt="${brand}" style="display:block;border-radius:12px;" />`
                          : `<div style="width:46px;height:46px;border-radius:12px;background:rgba(255,255,255,.22);color:#ffffff;font-size:22px;font-weight:800;text-align:center;line-height:46px;">E</div>`
                      }
                    </td>
                    <td style="vertical-align:middle;padding-left:14px;">
                      <div style="font-size:19px;font-weight:800;color:#ffffff;letter-spacing:-.2px;">${brand}</div>
                      <div style="font-size:10px;font-weight:600;letter-spacing:1.6px;text-transform:uppercase;color:rgba(255,255,255,.82);margin-top:2px;">Expo &amp; Event Management</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:36px 34px 30px;">
                ${
                  eyebrow
                    ? `<p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:${accent};">${escapeHtml(eyebrow)}</p>`
                    : ""
                }
                <h1 style="margin:0 0 14px;font-size:25px;line-height:1.25;font-weight:800;color:#0f172a;letter-spacing:-.4px;">${escapeHtml(heading)}</h1>
                <p style="margin:0;font-size:15px;line-height:1.7;color:#475569;">${intro}</p>
                ${detailsHtml}
                ${bulletsHtml}
                ${ctaHtml}
                ${fallbackHtml}
                ${noteHtml}
                <p style="margin:28px 0 0;font-size:12px;line-height:1.6;color:#94a3b8;">
                  This email was sent${recipientEmail ? ` to <strong style="color:#64748b;">${escapeHtml(recipientEmail)}</strong>` : ""} because of activity on your ${brand} account. If you did not request this, you can safely ignore it.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 34px;background:#0f172a;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="font-size:11px;line-height:1.6;color:#94a3b8;">
                      © ${year} ${brand} · Expo Management Platform<br/>
                      Need help? Reply to this email or contact the organizer from your dashboard.
                    </td>
                    <td align="right" style="font-size:11px;line-height:1.6;color:#64748b;white-space:nowrap;">
                      <a href="${escapeHtml(appLink("/"))}" style="color:#a5b4fc;text-decoration:none;font-weight:600;">Open EventSphere →</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <p style="margin:14px 0 0;font-size:10px;color:#94a3b8;">${brand} · Automated transactional message</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
};

/* ------------------------------------------------------------------ */
/* Core sender                                                         */
/* ------------------------------------------------------------------ */

const writeOutbox = (to, subject, html) => {
  if (!isDev()) return null;
  try {
    fs.mkdirSync(OUTBOX_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const safeTo = String(to).replace(/[^a-zA-Z0-9@._-]/g, "_");
    const file = path.join(OUTBOX_DIR, `${stamp}_${safeTo}.html`);
    fs.writeFileSync(file, html, "utf8");
    return file;
  } catch {
    return null;
  }
};

// Sends one email through the Brevo transactional API (HTTPS, port 443).
const sendViaBrevo = async ({ to, subject, html, text }) => {
  const logoUrl = hostedLogoUrl();
  const htmlContent = logoUrl ? html.split("cid:eventsphere-logo").join(logoUrl) : html;
  let response;
  try {
    response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: parseFrom(),
        to: [{ email: to }],
        subject,
        htmlContent,
        textContent: text || undefined,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    throw new Error(
      err?.name === "TimeoutError" ? "Brevo API request timed out" : err.message || "Brevo API request failed"
    );
  }
  const raw = await response.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = {};
  }
  if (!response.ok) {
    throw new Error(data.message || data.error || `Brevo API responded with status ${response.status}`);
  }
  return data.messageId || null;
};

export const sendMail = async ({ to, subject, html, text }) => {
  const outboxFile = writeOutbox(to, subject, html);
  const { transporter, mode } = await resolveTransporter();
  const result = {
    to,
    subject,
    delivered: false,
    mode: mode || "outbox",
    messageId: null,
    previewUrl: null,
    outboxFile,
    error: null,
  };

  if (mode === "brevo") {
    try {
      result.messageId = await sendViaBrevo({ to, subject, html, text });
      result.delivered = true;
    } catch (err) {
      result.error = err.message;
      console.error(`[email] Brevo API failed to send "${subject}" to ${to}: ${err.message}`);
    }
    return result;
  }

  if (!transporter) return result;

  try {
    const attachments = fs.existsSync(LOGO_PATH)
      ? [
          {
            filename: "logo.png",
            path: LOGO_PATH,
            cid: "eventsphere-logo",
            contentDisposition: "inline",
          },
        ]
      : [];
    const info = await transporter.sendMail({
      from: mailFrom(),
      to,
      subject,
      html,
      text: text || "",
      attachments,
    });
    result.delivered = true;
    result.messageId = info.messageId;
    if (result.mode === "ethereal") {
      const preview = nodemailer.getTestMessageUrl(info);
      if (preview) result.previewUrl = preview;
      console.log(`[email] Dev email preview for ${to}: ${result.previewUrl}`);
    }
  } catch (err) {
    result.error = err.message;
    console.error(`[email] Failed to send "${subject}" to ${to}: ${err.message}`);
  }
  return result;
};

/* ------------------------------------------------------------------ */
/* Transactional email builders                                        */
/* ------------------------------------------------------------------ */

export const sendVerificationEmail = async (user, rawToken) => {
  const url = appLink(`/verify-email/${rawToken}`);
  const firstName = String(user.name || "there").split(" ")[0];
  const html = renderEmail({
    preheader: `Verify your email to activate your ${companyName()} account.`,
    eyebrow: "Email verification",
    heading: `Welcome to EventSphere, ${escapeHtml(firstName)}!`,
    intro: `You're just one step away from exploring expos, booking sessions and connecting with exhibitors. Please confirm this email address to activate your <strong>${escapeHtml(user.role === "exhibitor" ? "Exhibitor" : "Attendee")}</strong> account.`,
    details: [
      { label: "Account", value: user.name },
      { label: "Email address", value: user.email },
      { label: "Role", value: user.role === "exhibitor" ? "Exhibitor" : user.role === "admin" ? "Organizer" : "Attendee" },
    ],
    ctaLabel: "Verify my email address",
    ctaUrl: url,
    note: "This verification link expires in 24 hours. You will be able to log in only after your email is verified.",
    recipientEmail: user.email,
  });
  const text = `Welcome to EventSphere, ${firstName}!\n\nVerify your email to activate your account:\n${url}\n\nThis link expires in 24 hours. You can only log in after verifying your email.\n\n— EventSphere Management`;
  const result = await sendMail({ to: user.email, subject: "Verify your email address · EventSphere", html, text });
  return { ...result, verificationUrl: url };
};

export const sendPasswordResetEmail = async (user, rawToken) => {
  const url = appLink(`/reset-password/${rawToken}`);
  const firstName = String(user.name || "there").split(" ")[0];
  const html = renderEmail({
    preheader: "Reset your EventSphere password.",
    eyebrow: "Password reset",
    heading: "Reset your password",
    intro: `Hi ${escapeHtml(firstName)}, we received a request to reset the password for your ${companyName()} account. Click the button below to choose a new password.`,
    details: [
      { label: "Account email", value: user.email },
      { label: "Requested at", value: new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) },
    ],
    ctaLabel: "Choose a new password",
    ctaUrl: url,
    note: "This reset link is valid for 15 minutes and can be used only once. If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.",
    accent: "#4338ca",
    accentEnd: "#c026d3",
    recipientEmail: user.email,
  });
  const text = `Hi ${firstName},\n\nReset your EventSphere password using this link (valid for 15 minutes):\n${url}\n\nIf you did not request this, ignore this email.\n\n— EventSphere Management`;
  const result = await sendMail({ to: user.email, subject: "Reset your EventSphere password", html, text });
  return { ...result, resetUrl: url };
};

export const sendPasswordChangedEmail = async (user) => {
  const firstName = String(user.name || "there").split(" ")[0];
  const html = renderEmail({
    preheader: "Your EventSphere password was changed.",
    eyebrow: "Security alert",
    heading: "Your password was updated",
    intro: `Hi ${escapeHtml(firstName)}, this is a confirmation that the password for your ${companyName()} account was changed successfully.`,
    details: [
      { label: "Account email", value: user.email },
      { label: "Changed at", value: new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) },
    ],
    ctaLabel: "Go to EventSphere",
    ctaUrl: appLink("/login"),
    note: "If you did not make this change, reset your password immediately using “Forgot password” and contact the organizer.",
    accent: "#0f766e",
    accentEnd: "#2563eb",
    recipientEmail: user.email,
  });
  const text = `Your EventSphere password was changed at ${new Date().toLocaleString()}.\nIf this wasn't you, reset your password immediately.\n\n— EventSphere Management`;
  return sendMail({ to: user.email, subject: "Your EventSphere password was changed", html, text });
};

export const sendWelcomeEmail = async (user) => {
  const firstName = String(user.name || "there").split(" ")[0];
  const role = user.role === "exhibitor" ? "exhibitor" : "attendee";
  const tips =
    role === "exhibitor"
      ? [
          "Browse published expos and apply to exhibit your company.",
          "Once approved, reserve a booth from the expo floor plan.",
          "Keep your company profile, logo and product list up to date.",
        ]
      : [
          "Register for published expos to unlock session booking.",
          "Book sessions and save them to your phone calendar.",
          "Discover exhibitors, bookmark favourites and message them directly.",
        ];
  const html = renderEmail({
    preheader: "Your EventSphere account is verified — welcome aboard!",
    eyebrow: "You're verified",
    heading: `Your account is ready, ${escapeHtml(firstName)}!`,
    intro: `Thanks for verifying your email address. Your <strong>${escapeHtml(role === "exhibitor" ? "Exhibitor" : "Attendee")}</strong> account is now active and you can log in to EventSphere.`,
    bullets: tips,
    ctaLabel: "Log in to EventSphere",
    ctaUrl: appLink("/login"),
    note: "For your security, never share your password or verification links with anyone.",
    accent: "#059669",
    accentEnd: "#4f46e5",
    recipientEmail: user.email,
  });
  const text = `Welcome aboard, ${firstName}! Your EventSphere account is verified. Log in: ${appLink("/login")}`;
  return sendMail({ to: user.email, subject: "Welcome to EventSphere — your account is verified", html, text });
};
