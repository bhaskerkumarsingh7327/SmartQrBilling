import { Router } from "express";
import validate from "../middleware/validate.js";
import validateObjectId from "../middleware/validateParams.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { ROLES } from "../models/User.js";
import {
  createMallSchema,
  updateMallInfoSchema,
  updateMallFullSchema,
  updateStatusSchema,
} from "../validators/mallValidator.js";
import {
  createMall,
  getMalls,
  getMall,
  updateMall,
  updateMallStatus,
} from "../controllers/mallController.js";

const router = Router();
const { SUPER_ADMIN, MALL_ADMIN } = ROLES;

router.use(protect);

router.post("/", authorize(SUPER_ADMIN), validate(createMallSchema), createMall);
router.get("/", authorize(SUPER_ADMIN, MALL_ADMIN), getMalls);
router.get("/:id", authorize(SUPER_ADMIN, MALL_ADMIN), validateObjectId("id"), getMall);

// Super Admin may change every field, Mall Admin only the info fields
router.patch(
  "/:id",
  authorize(SUPER_ADMIN, MALL_ADMIN),
  validateObjectId("id"),
  (req, res, next) =>
    validate(req.user.role === SUPER_ADMIN ? updateMallFullSchema : updateMallInfoSchema)(req, res, next),
  updateMall
);

router.patch(
  "/:id/status",
  authorize(SUPER_ADMIN),
  validateObjectId("id"),
  validate(updateStatusSchema),
  updateMallStatus
);

export default router;