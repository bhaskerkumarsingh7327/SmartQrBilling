import { Router } from "express";
import validate from "../middleware/validate.js";
import validateObjectId from "../middleware/validateParams.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { ROLES } from "../models/User.js";
import {
  createShopSuperSchema,
  createShopMallAdminSchema,
  updateShopFullSchema,
  updateShopBasicSchema,
  updateShopStatusSchema,
} from "../validators/shopValidator.js";
import {
  createShop,
  getShops,
  getShop,
  updateShop,
  updateShopStatus,
} from "../controllers/shopController.js";

const router = Router();
const { SUPER_ADMIN, MALL_ADMIN, SHOPKEEPER } = ROLES;

router.use(protect);

router.post(
  "/",
  authorize(SUPER_ADMIN, MALL_ADMIN),
  (req, res, next) =>
    validate(req.user.role === SUPER_ADMIN ? createShopSuperSchema : createShopMallAdminSchema)(req, res, next),
  createShop
);

router.get("/", authorize(SUPER_ADMIN, MALL_ADMIN, SHOPKEEPER), getShops);
router.get("/:id", authorize(SUPER_ADMIN, MALL_ADMIN, SHOPKEEPER), validateObjectId("id"), getShop);

router.patch(
  "/:id",
  authorize(SUPER_ADMIN, MALL_ADMIN, SHOPKEEPER),
  validateObjectId("id"),
  (req, res, next) =>
    validate(req.user.role === SHOPKEEPER ? updateShopBasicSchema : updateShopFullSchema)(req, res, next),
  updateShop
);

router.patch(
  "/:id/status",
  authorize(SUPER_ADMIN, MALL_ADMIN),
  validateObjectId("id"),
  validate(updateShopStatusSchema),
  updateShopStatus
);

export default router;