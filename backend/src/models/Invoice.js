import mongoose from "mongoose";

export const INVOICE_STATUS = { ISSUED: "issued", CANCELLED: "cancelled" };

// Financial year runs April to March, calculated in IST
export const getFinancialYear = (date = new Date()) => {
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  const month = ist.getUTCMonth(); // 0 = January
  const startYear = month >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  const startShort = String(startYear % 100).padStart(2, "0");
  const endShort = String((startYear + 1) % 100).padStart(2, "0");
  return { label: `${startYear}-${endShort}`, short: `${startShort}${endShort}` };
};

const paise = (extra = {}) => ({
  type: Number,
  required: true,
  min: 0,
  immutable: true,
  validate: {
    validator: Number.isInteger,
    message: "{PATH} must be a whole number (store money in paise)",
  },
  ...extra,
});

const addressSchema = new mongoose.Schema(
  {
    line1: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
  },
  { _id: false }
);

const invoiceItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, uppercase: true, trim: true },
    attributes: { size: String, colour: String, model: String },
    hsnCode: { type: String },
    gstRate: { type: Number, required: true, min: 0, max: 40 },
    taxInclusive: { type: Boolean, required: true },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: "Quantity must be a whole number" },
    },
    unitPrice: paise({ immutable: false }),
    grossAmount: paise({ immutable: false }),
    discountAmount: paise({ immutable: false, default: 0 }),
    taxableAmount: paise({ immutable: false }),
    cgst: paise({ immutable: false, default: 0 }),
    sgst: paise({ immutable: false, default: 0 }),
    igst: paise({ immutable: false, default: 0 }),
    lineTotal: paise({ immutable: false }),
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    shop: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: [true, "Shop is required"], immutable: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: [true, "Order is required"], immutable: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", required: [true, "Payment is required"], immutable: true },

    invoiceNumber: {
      type: String,
      required: [true, "Invoice number is required"],
      immutable: true,
      uppercase: true,
      trim: true,
      maxlength: [16, "Invoice number cannot exceed 16 characters (GST rule)"],
      match: [/^[A-Z0-9/-]+$/, "Invoice number can have only letters, numbers, / and -"],
    },
    invoiceDate: { type: Date, default: Date.now, immutable: true },
    financialYear: { type: String, match: /^[0-9]{4}-[0-9]{2}$/, immutable: true },

    // ---- snapshot of the seller (shop) ----
    seller: {
      type: new mongoose.Schema(
        {
          name: { type: String, required: true, trim: true },
          gstin: { type: String, uppercase: true, trim: true },
          stateCode: { type: String, match: /^[0-9]{2}$/ },
          address: addressSchema,
          phone: String,
          email: String,
        },
        { _id: false }
      ),
      required: true,
      immutable: true,
    },

    // ---- snapshot of the buyer ----
    buyer: {
      type: new mongoose.Schema(
        {
          name: { type: String, trim: true },
          phone: { type: String, trim: true },
          email: { type: String, lowercase: true, trim: true },
          gstin: { type: String, uppercase: true, trim: true },
          stateCode: { type: String, match: /^[0-9]{2}$/ },
          address: addressSchema,
        },
        { _id: false }
      ),
      immutable: true,
    },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, immutable: true },

    items: {
      type: [invoiceItemSchema],
      immutable: true,
      validate: [(items) => items.length > 0, "An invoice needs at least one item"],
    },

    // ---- totals (paise) ----
    subtotal: paise(),
    discountTotal: paise({ default: 0 }),
    taxableTotal: paise(),
    cgstTotal: paise({ default: 0 }),
    sgstTotal: paise({ default: 0 }),
    igstTotal: paise({ default: 0 }),
    taxTotal: paise({ default: 0 }),
    roundOff: {
      type: Number,
      default: 0,
      immutable: true,
      validate: { validator: Number.isInteger, message: "roundOff must be a whole number (paise)" },
    },
    grandTotal: paise(),

    taxType: { type: String, enum: ["intra_state", "inter_state"], required: true, immutable: true },
    placeOfSupply: { type: String, match: /^[0-9]{2}$/, immutable: true },
    couponCode: { type: String, uppercase: true, trim: true, immutable: true },
    paymentMethod: { type: String, enum: ["cash", "upi", "card", "online"], required: true, immutable: true },
    paymentReference: { type: String, trim: true, immutable: true },

    // ---- the only fields that may change after issue ----
    status: { type: String, enum: Object.values(INVOICE_STATUS), default: INVOICE_STATUS.ISSUED },
    cancelledAt: { type: Date },
    cancelReason: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true }
);

invoiceSchema.pre("validate", function () {
  if (!this.financialYear) {
    this.financialYear = getFinancialYear(this.invoiceDate || new Date()).label;
  }

  const sum = (key) => this.items.reduce((total, i) => total + (Number(i[key]) || 0), 0);

  if (this.subtotal !== sum("grossAmount")) {
    this.invalidate("subtotal", "subtotal must equal the sum of item gross amounts");
  }
  if (this.discountTotal !== sum("discountAmount")) {
    this.invalidate("discountTotal", "discountTotal must equal the sum of item discounts");
  }
  if (this.taxableTotal !== sum("taxableAmount")) {
    this.invalidate("taxableTotal", "taxableTotal must equal the sum of item taxable amounts");
  }
  if (this.cgstTotal !== sum("cgst") || this.sgstTotal !== sum("sgst") || this.igstTotal !== sum("igst")) {
    this.invalidate("taxTotal", "Tax totals must match the item taxes");
  }
  if (this.taxTotal !== this.cgstTotal + this.sgstTotal + this.igstTotal) {
    this.invalidate("taxTotal", "taxTotal must equal cgst + sgst + igst");
  }
  if (this.grandTotal !== sum("lineTotal") + this.roundOff) {
    this.invalidate("grandTotal", "grandTotal must equal the sum of line totals plus roundOff");
  }

  if (this.status === INVOICE_STATUS.CANCELLED) {
    if (!this.cancelReason) this.invalidate("cancelReason", "Cancel reason is required");
    if (!this.cancelledAt) this.cancelledAt = new Date();
  }
});

// Invoices can never be deleted (cancel them instead)
const blockedDeletes = ["deleteOne", "deleteMany", "findOneAndDelete", "replaceOne"];
invoiceSchema.pre(blockedDeletes, function () {
  throw new Error("Invoices cannot be deleted or replaced (cancel the invoice instead)");
});

invoiceSchema.index({ shop: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ order: 1 }, { unique: true }); // one invoice per order
invoiceSchema.index({ shop: 1, invoiceDate: -1 });
invoiceSchema.index({ shop: 1, financialYear: 1, status: 1 });
invoiceSchema.index({ customer: 1, invoiceDate: -1 });

const Invoice = mongoose.model("Invoice", invoiceSchema);

export default Invoice;