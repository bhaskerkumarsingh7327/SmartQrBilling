import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
  {
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: [true, "Shop is required"],
    },
    offer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Offer",
      required: [true, "Offer is required"],
    },
    code: {
      type: String,
      required: [true, "Coupon code is required"],
      uppercase: true,
      trim: true,
      match: [/^[A-Z0-9_-]{4,20}$/, "Coupon code must be 4-20 letters, numbers, - or _"],
    },
    usageLimit: { type: Number, min: 1, default: null }, // null = unlimited
    usedCount: { type: Number, default: 0, min: 0 },
    perCustomerLimit: { type: Number, min: 1, default: 1 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// Same code can exist in two different shops, but not twice in one shop
couponSchema.index({ shop: 1, code: 1 }, { unique: true });
couponSchema.index({ offer: 1 });

const Coupon = mongoose.model("Coupon", couponSchema);

export default Coupon;