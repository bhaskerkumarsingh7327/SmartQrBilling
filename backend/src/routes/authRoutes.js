import { Router } from "express";
import validate from "../middleware/validate.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} from "../validators/authValidator.js";
import {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
} from "../controllers/authController.js";

const router = Router();

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);

router.get("/me", protect, getMe);
router.patch("/me", protect, validate(updateProfileSchema), updateMe);
router.patch(
  "/change-password",
  protect,
  authLimiter,
  validate(changePasswordSchema),
  changePassword
);



export default router;