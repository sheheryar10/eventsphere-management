import { z } from "zod";

/**
 * Validate req.body with a Zod schema. Unknown keys are stripped and a clear
 * 400 error is returned when something is invalid.
 */
export const validateBody = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const issues = parsed.error.issues || [];
    res.status(400);
    const message = issues
      .map((i) => `${i.path.join(".") || "field"}: ${i.message}`)
      .join("; ");
    return next(new Error(message || "Invalid request data"));
  }
  req.body = parsed.data;
  next();
};

export const validateQuery = (schema) => (req, res, next) => {
  const parsed = schema.safeParse(req.query ?? {});
  if (!parsed.success) {
    const issues = parsed.error.issues || [];
    res.status(400);
    return next(
      new Error(issues.map((i) => `${i.path.join(".") || "query"}: ${i.message}`).join("; "))
    );
  }
  req.validatedQuery = parsed.data;
  next();
};

export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password is too long")
  .regex(/[A-Za-z]/, "Password must include at least one letter")
  .regex(/\d/, "Password must include at least one number");

export const emailSchema = z.string().trim().toLowerCase().email("Please provide a valid email address");

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid id");

export const httpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Please enter a valid http(s) URL");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(["attendee", "exhibitor"]).optional().default("attendee"),
  phone: z.string().trim().max(30).optional().default(""),
  companyName: z.string().trim().max(120).optional().default(""),
  companyCategory: z.string().trim().max(80).optional().default(""),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  password: passwordSchema,
});

export const resendVerificationSchema = z.object({
  email: emailSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(128),
  newPassword: passwordSchema,
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  company: z
    .object({
      name: z.string().trim().max(120).optional(),
      category: z.string().trim().max(80).optional(),
      description: z.string().trim().max(4000).optional(),
      logoUrl: z
        .string()
        .trim()
        .max(500)
        .refine(
          (v) => v === "" || /^(https?:\/\/|\/uploads\/)/i.test(v),
          "Logo must be an uploaded file or http(s) URL"
        )
        .optional(),
      website: httpUrlSchema.optional(),
      products: z.array(z.string().trim().max(80)).max(30).optional(),
      staff: z
        .array(
          z.object({
            name: z.string().trim().max(80).optional().default(""),
            role: z.string().trim().max(80).optional().default(""),
          })
        )
        .max(30)
        .optional(),
    })
    .optional(),
});
