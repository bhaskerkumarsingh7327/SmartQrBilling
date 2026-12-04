import rateLimit from "express-rate-limit";

const handler = (message) => (req, res) =>
  res.status(429).json({ success: false, message });

// Login and register: 10 attempts per 15 minutes per IP
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: handler("Too many attempts, please try again after 15 minutes"),
});