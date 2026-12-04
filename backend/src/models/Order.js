import mongoose from "mongoose";

export const ORDER_SOURCES = { CUSTOMER: "customer", POS: "pos" };
export const ORDER_STATUS = { PENDING: "pending", COMPLETED: "completed", CANCELLED: "cancelled" };
export const PAYMENT_STATUS = { UNPAID: "unpaid", PAID: "paid", FAILED: "failed", REFUNDED: "refunded" };
export const TAX_TYPES = { INTRA_STATE: "intra_state", INTER_STATE: "inter_state" };

// Every money field is stored in paise as a whole number
const paise = (extra = {}) => ({
  type: Number,
  required: true,
  min: 0,
  validate: {
    validator: Number.isInteger,
    message: "{PATH} must be a whole number (store money in paise)",
  },
  ...extra,
});

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    // ---- snapshot of the product at the time of purchase ----
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, uppercase: true, trim: true },
    attributes: {
      size: String,
      colour: String,
      model: String,
    },
    hsnCode: { type: String },
    gstRate: { type: Number, required: true, min: 0, max: 40 },
    taxInclusive: { type: Boolean, required: true },
    // ---- money snapshot (paise) ----
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "Quantity must be a whole number" },
    },
    unitPrice: paise(),
    grossAmount: paise(), // unitPrice x quantity
    discountAmount: paise({ default: 0 }),
    taxableAmount: paise(),
    cgst: paise({ default: 0 }),
    sgst: paise({ default: 0 }),
    igst: paise({ default: 0 }),
    lineTotal: paise(), // taxableAmount + cgst + sgst + igst
    appliedOffers: [
      {
        _id: false,
        offer: { type: mongoose.Schema.Types.ObjectId, ref: "Offer" },
        name: String,
        type: String,
        amount: paise(), // how much this offer reduced
      },
    ],
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    shop: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: [true, "Shop is required"] },
    orderNumber: { type: String, required: [true, "Order number is required"], trim: true, immutable: true },
    source: { type: String, enum: Object.values(ORDER_SOURCES), required: true },

    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    customerDetails: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      email: { type: String, lowercase: true, trim: true },
      gstin: { type: String, uppercase: true, trim: true },
      stateCode: { type: String, match: /^[0-9]{2}$/ },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // cashier for POS orders

    items: {
      type: [orderItemSchema],
      immutable: true,
      validate: [(items) => items.length > 0, "An order needs at least one item"],
    },

    // ---- totals (paise) ----
    subtotal: paise(), // sum of grossAmount
    discountTotal: paise({ default: 0 }),
    taxableTotal: paise(),
    cgstTotal: paise({ default: 0 }),
    sgstTotal: paise({ default: 0 }),
    igstTotal: paise({ default: 0 }),
    taxTotal: paise({ default: 0 }),
    roundOff: {
      type: Number,
      default: 0,
      validate: { validator: Number.isInteger, message: "roundOff must be a whole number (paise)" },
    }, // can be negative
    grandTotal: paise({ immutable: true }),

    couponCode: { type: String, uppercase: true, trim: true },
    taxType: { type: String, enum: Object.values(TAX_TYPES), required: true },
    placeOfSupply: { type: String, match: /^[0-9]{2}$/ }, // state code

    status: { type: String, enum: Object.values(ORDER_STATUS), default: ORDER_STATUS.PENDING },
    paymentStatus: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.UNPAID },
    idempotencyKey: { type: String, trim: true, maxlength: 80, immutable: true },
    cancelledAt: { type: Date },
    cancelReason: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

orderSchema.pre("validate", function () {
  const sum = (arr, key) => arr.reduce((total, i) => total + (Number(i[key]) || 0), 0);

  // ---- item level checks ----
  this.items.forEach((item, idx) => {
    const at = (field, msg) => this.invalidate(`items.${idx}.${field}`, msg);

    if (item.grossAmount !== item.unitPrice * item.quantity) {
      at("grossAmount", "grossAmount must equal unitPrice x quantity");
    }
    if (item.discountAmount > item.grossAmount) {
      at("discountAmount", "Discount cannot be more than the item amount");
    }
    if (item.lineTotal !== item.taxableAmount + item.cgst + item.sgst + item.igst) {
      at("lineTotal", "lineTotal must equal taxableAmount + cgst + sgst + igst");
    }
    if (this.taxType === TAX_TYPES.INTRA_STATE && (item.igst !== 0 || item.cgst !== item.sgst)) {
      at("igst", "Intra-state sale needs equal CGST and SGST, and no IGST");
    }
    if (this.taxType === TAX_TYPES.INTER_STATE && (item.cgst !== 0 || item.sgst !== 0)) {
      at("cgst", "Inter-state sale needs IGST only");
    }
  });

  // ---- order level checks ----
  const items = this.items;
  if (this.subtotal !== sum(items, "grossAmount")) {
    this.invalidate("subtotal", "subtotal must equal the sum of item gross amounts");
  }
  if (this.discountTotal !== sum(items, "discountAmount")) {
    this.invalidate("discountTotal", "discountTotal must equal the sum of item discounts");
  }
  if (this.taxableTotal !== sum(items, "taxableAmount")) {
    this.invalidate("taxableTotal", "taxableTotal must equal the sum of item taxable amounts");
  }
  if (
    this.cgstTotal !== sum(items, "cgst") ||
    this.sgstTotal !== sum(items, "sgst") ||
    this.igstTotal !== sum(items, "igst")
  ) {
    this.invalidate("taxTotal", "Tax totals must match the item taxes");
  }
  if (this.taxTotal !== this.cgstTotal + this.sgstTotal + this.igstTotal) {
    this.invalidate("taxTotal", "taxTotal must equal cgst + sgst + igst");
  }
  if (this.grandTotal !== sum(items, "lineTotal") + this.roundOff) {
    this.invalidate("grandTotal", "grandTotal must equal the sum of line totals plus roundOff");
  }

  // ---- status rules ----
  if (this.status === ORDER_STATUS.COMPLETED && this.paymentStatus !== PAYMENT_STATUS.PAID) {
    this.invalidate("status", "An order cannot be completed until payment is confirmed");
  }
  if (this.status === ORDER_STATUS.CANCELLED && !this.cancelledAt) {
    this.cancelledAt = new Date();
  }
});

orderSchema.index({ shop: 1, orderNumber: 1 }, { unique: true });
orderSchema.index(
  { shop: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);
orderSchema.index({ shop: 1, createdAt: -1 });
orderSchema.index({ shop: 1, status: 1, paymentStatus: 1 });
orderSchema.index({ customer: 1, createdAt: -1 });

const Order = mongoose.model("Order", orderSchema);

export default Order;