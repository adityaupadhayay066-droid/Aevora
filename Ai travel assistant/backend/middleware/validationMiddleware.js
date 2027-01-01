const { z } = require('zod');

// ─── Zod Schemas (.passthrough() ensures extra fields like turnstileToken or device_id aren't stripped) ───

const SPECIAL_CHAR_REGEX = /[@$!%*?&#^()_\-+=.,:;~]/;
const SPECIAL_CHAR_MESSAGE = "Your password must contain at least one special character.";

const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100, "Name too long").trim(),
  email: z.string().email("Invalid email format").trim().toLowerCase(),
  password: z.string().min(1, "Password is required").max(128, "Password too long").regex(SPECIAL_CHAR_REGEX, SPECIAL_CHAR_MESSAGE),
  phone: z.string().optional()
}).passthrough();

const loginSchema = z.object({
  email: z.string().email("Invalid email format").trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
  device_id: z.string().optional()
}).passthrough();

const adminLoginSchema = z.object({
  email: z.string().email("Invalid email format").trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
}).passthrough();

const adminRegisterSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100, "Name too long").trim(),
  email: z.string().email("Invalid email format").trim().toLowerCase(),
  password: z.string().min(1, "Password is required").max(128, "Password too long").regex(SPECIAL_CHAR_REGEX, SPECIAL_CHAR_MESSAGE),
  adminSecret: z.string().optional()
}).passthrough();

const passwordUpdateSchema = z.object({
  currentPassword: z.string().min(1, "Current password required"),
  newPassword: z.string().min(1, "Password is required").max(128).regex(SPECIAL_CHAR_REGEX, SPECIAL_CHAR_MESSAGE)
}).passthrough();

const forgotPasswordSchema = z.object({
  email: z.string().email("Valid email address is required").trim().toLowerCase()
}).passthrough();

const verifyResetOtpSchema = z.object({
  email: z.string().email("Valid email address is required").trim().toLowerCase(),
  otp: z.string().trim().regex(/^\d{6}$/, "A valid 6-digit verification code is required")
}).passthrough();

const resetPasswordSchema = z.object({
  email: z.string().email("Valid email address is required").trim().toLowerCase().optional(),
  token: z.string().min(1).optional(),
  resetToken: z.string().min(1).optional(),
  otp: z.string().trim().regex(/^\d{6}$/, "A valid 6-digit verification code is required").optional(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128, "Password too long").regex(SPECIAL_CHAR_REGEX, SPECIAL_CHAR_MESSAGE).optional(),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(128, "Password too long").regex(SPECIAL_CHAR_REGEX, SPECIAL_CHAR_MESSAGE).optional()
}).passthrough().refine(
  (data) => Boolean(data.password || data.newPassword),
  { message: "New password is required", path: ["newPassword"] }
).refine(
  (data) => Boolean(data.token || data.resetToken || (data.email && data.otp)),
  { message: "Either a reset token or email with 6-digit OTP is required", path: ["resetToken"] }
);

// ─── Middleware Factory ───
const validateRequest = (schema) => {
  return (req, res, next) => {
    try {
      // Parse and sanitize the body
      const parsedData = schema.parse(req.body);
      req.body = parsedData; // Replace body with sanitized data
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.issues.map(err => `${err.path.join('.')}: ${err.message}`);
        return res.status(400).json({ 
          message: 'Invalid request data', 
          errors 
        });
      }
      next(error);
    }
  };
};

module.exports = {
  validateRequest,
  schemas: {
    register: registerSchema,
    login: loginSchema,
    adminLogin: adminLoginSchema,
    adminRegister: adminRegisterSchema,
    passwordUpdate: passwordUpdateSchema,
    forgotPassword: forgotPasswordSchema,
    verifyResetOtp: verifyResetOtpSchema,
    resetPassword: resetPasswordSchema
  }
};
