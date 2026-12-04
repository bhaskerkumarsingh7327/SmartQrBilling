import mongoose from "mongoose";

export const OFFER_TYPES = {
  PERCENTAGE: "percentage",
  FLAT: "flat",
  BUY_X_GET_Y: "buy_x_get_y",
};

export const OFFER_SCOPES = {
  PRODUCT: "product",
  CATEGORY: "category",
  CART: "cart",
};

const isWholeNumber = {
  validator: Number.isInteger,
  message: "{PATH} must be a whole number (store money in paise)",
};

const timeFormat = {
  validator: (v) => v == null || /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v),
  message: "{PATH} must be in HH:mm format (24 hours)",
};

const offerSchema = new mongoose.Schema(
  {
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: [true, "Shop is required"],
    },
    name: {
      type: String,
      required: [true, "Offer name is required"],
      trim: true,
      minlength: [2, "Offer name must be at least 2 characters"],
      maxlength: [100, "Offer name cannot exceed 100 characters"],
    },
    description: { type: String, trim: true, maxlength: 300 },

    type: {
      type: String,
      enum: Object.values(OFFER_TYPES),
      required: [true, "Offer type is required"],
    },
    scope: {
      type: String,
      enum: Object.values(OFFER_SCOPES),
      required: [true, "Offer scope is required"],
    },
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],

    // Discount values (only the ones matching "type" are used)
    percentage: { type: Number, min: [0, "Percentage cannot be negative"], max: [100, "Percentage cannot exceed 100"] },
    flatAmount: { type: Number, min: [0, "Flat amount cannot be negative"], validate: isWholeNumber }, // paise
    buyQuantity: { type: Number, min: 1, validate: isWholeNumber },
    getQuantity: { type: Number, min: 1, validate: isWholeNumber },

    // Conditions
    minPurchaseAmount: { type: Number, default: 0, min: 0, validate: isWholeNumber }, // paise
    maxDiscount: { type: Number, min: 0, validate: isWholeNumber }, // paise, cap for percentage offers
    startDate: { type: Date, required: [true, "Start date is required"] },
    endDate: { type: Date, required: [true, "End date is required"] },
    dailyWindow: {
      startTime: { type: String, validate: timeFormat },
      endTime: { type: String, validate: timeFormat },
    },
    daysOfWeek: [{ type: Number, min: 0, max: 6 }], // 0 = Sunday ... 6 = Saturday. Empty = every day
    customerEligibility: {
      type: String,
      enum: ["all", "registered", "first_purchase"],
      default: "all",
    },

    // Stacking rules
    priority: { type: Number, default: 0 }, // higher number = applied first
    stackable: { type: Boolean, default: false },

    requiresCoupon: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

offerSchema.pre("validate", function () {
  // Value rules per type
  if (this.type === OFFER_TYPES.PERCENTAGE) {
    if (!(this.percentage > 0)) {
      this.invalidate("percentage", "Percentage must be greater than 0 for a percentage offer");
    }
  }
  if (this.type === OFFER_TYPES.FLAT) {
    if (!(this.flatAmount > 0)) {
      this.invalidate("flatAmount", "Flat amount must be greater than 0 for a flat offer");
    }
  }
  if (this.type === OFFER_TYPES.BUY_X_GET_Y) {
    if (!this.buyQuantity) this.invalidate("buyQuantity", "Buy quantity is required");
    if (!this.getQuantity) this.invalidate("getQuantity", "Get quantity is required");
    if (this.scope === OFFER_SCOPES.CART) {
      this.invalidate("scope", "Buy X Get Y needs a product or category scope");
    }
  }

  // Scope rules
  if (this.scope === OFFER_SCOPES.PRODUCT && this.products.length === 0) {
    this.invalidate("products", "Select at least one product");
  }
  if (this.scope === OFFER_SCOPES.CATEGORY && this.categories.length === 0) {
    this.invalidate("categories", "Select at least one category");
  }

  // Date rules
  if (this.startDate && this.endDate && this.endDate <= this.startDate) {
    this.invalidate("endDate", "End date must be after start date");
  }

  // Daily window: both times or none
  const { startTime, endTime } = this.dailyWindow || {};
  if ((startTime && !endTime) || (!startTime && endTime)) {
    this.invalidate("dailyWindow", "Provide both start time and end time");
  }
});

offerSchema.index({ shop: 1, isActive: 1, startDate: 1, endDate: 1 });
// Two array fields cannot be in one index, so they get separate indexes
offerSchema.index({ shop: 1, products: 1 });
offerSchema.index({ shop: 1, categories: 1 });

const Offer = mongoose.model("Offer", offerSchema);

export default Offer;