import Mall from "../models/Mall.js";
import Shop from "../models/Shop.js";
import { ROLES } from "../models/User.js";
import ApiError from "../utils/ApiError.js";

// Tenant check for every role. Runs BEFORE any data is returned or changed.
const assertShopAccess = (user, shop) => {
  if (user.role === ROLES.SUPER_ADMIN) return;
  if (user.role === ROLES.MALL_ADMIN && shop.mall && String(shop.mall) === String(user.mall)) return;
  if (user.role === ROLES.SHOPKEEPER && String(shop._id) === String(user.shop)) return;
  throw new ApiError(403, "You do not have access to this shop");
};

const applyUpdates = (shop, body) => {
  const { name, code, type, address, contact, gst, invoicePrefix } = body;
  if (name !== undefined) shop.name = name;
  if (code !== undefined) shop.code = code;
  if (type !== undefined) shop.type = type;
  if (address !== undefined) shop.address = address;
  if (contact !== undefined) shop.contact = contact;
  if (gst !== undefined) shop.gst = gst;
  if (invoicePrefix !== undefined) shop.invoiceSettings.prefix = invoicePrefix;
};

export const createShop = async (req, res) => {
  const { invoicePrefix, ...data } = req.body;

  if (req.user.role === ROLES.MALL_ADMIN) {
    data.mall = req.user.mall; // always his own mall
  }

  if (data.mall) {
    const mall = await Mall.findById(data.mall);
    if (!mall) throw new ApiError(404, "Mall not found");
    if (mall.status !== "active") {
      throw new ApiError(400, "Shops can only be added to an active mall");
    }
  }

  if (invoicePrefix) data.invoiceSettings = { prefix: invoicePrefix };

  const shop = await Shop.create(data);
  res.status(201).json({ success: true, shop });
};

export const getShops = async (req, res) => {
  const filter = {};

  if (req.user.role === ROLES.MALL_ADMIN) filter.mall = req.user.mall;
  if (req.user.role === ROLES.SHOPKEEPER) filter._id = req.user.shop;

  // Optional filters (wrapped in String() to block query-object injection)
  if (req.query.status) filter.status = String(req.query.status);
  if (req.user.role === ROLES.SUPER_ADMIN && req.query.mall) {
    filter.mall = String(req.query.mall);
  }

  const shops = await Shop.find(filter).populate("mall", "name code").sort({ name: 1 });
  res.status(200).json({ success: true, count: shops.length, shops });
};

export const getShop = async (req, res) => {
  const shop = await Shop.findById(req.params.id).populate("mall", "name code");
  if (!shop) throw new ApiError(404, "Shop not found");

  assertShopAccess(req.user, shop.populated("mall") ? { ...shop.toObject(), mall: shop.mall._id } : shop);
  res.status(200).json({ success: true, shop });
};

export const updateShop = async (req, res) => {
  const shop = await Shop.findById(req.params.id);
  if (!shop) throw new ApiError(404, "Shop not found");

  assertShopAccess(req.user, shop);
  applyUpdates(shop, req.body);

  await shop.save();
  res.status(200).json({ success: true, shop });
};

export const updateShopStatus = async (req, res) => {
  const shop = await Shop.findById(req.params.id);
  if (!shop) throw new ApiError(404, "Shop not found");

  assertShopAccess(req.user, shop);
  shop.status = req.body.status;

  await shop.save();
  res.status(200).json({ success: true, shop });
};