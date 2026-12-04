import Mall from "../models/Mall.js";
import Shop from "../models/Shop.js";
import { ROLES } from "../models/User.js";
import ApiError from "../utils/ApiError.js";

// Tenant check: Super Admin sees every mall, Mall Admin only his own
const assertMallAccess = (user, mallId) => {
  if (user.role === ROLES.SUPER_ADMIN) return;
  if (user.role === ROLES.MALL_ADMIN && String(user.mall) === String(mallId)) return;
  throw new ApiError(403, "You do not have access to this mall");
};

export const createMall = async (req, res) => {
  const mall = await Mall.create(req.body);
  res.status(201).json({ success: true, mall });
};

export const getMalls = async (req, res) => {
  const filter = req.user.role === ROLES.MALL_ADMIN ? { _id: req.user.mall } : {};
  if (req.query.status) filter.status = String(req.query.status);

  const malls = await Mall.find(filter).sort({ name: 1 });
  res.status(200).json({ success: true, count: malls.length, malls });
};

export const getMall = async (req, res) => {
  assertMallAccess(req.user, req.params.id);

  const mall = await Mall.findById(req.params.id);
  if (!mall) throw new ApiError(404, "Mall not found");

  const shopCount = await Shop.countDocuments({ mall: mall._id });
  res.status(200).json({ success: true, mall, shopCount });
};

export const updateMall = async (req, res) => {
  assertMallAccess(req.user, req.params.id);

  const mall = await Mall.findById(req.params.id);
  if (!mall) throw new ApiError(404, "Mall not found");

  const { name, code, address, contact } = req.body;
  if (name !== undefined) mall.name = name;
  if (code !== undefined) mall.code = code;
  if (address !== undefined) mall.address = address;
  if (contact !== undefined) mall.contact = contact;

  await mall.save();
  res.status(200).json({ success: true, mall });
};

export const updateMallStatus = async (req, res) => {
  const mall = await Mall.findById(req.params.id);
  if (!mall) throw new ApiError(404, "Mall not found");

  mall.status = req.body.status;
  await mall.save();
  res.status(200).json({ success: true, mall });
};