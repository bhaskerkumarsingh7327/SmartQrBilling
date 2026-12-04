import mongoose from "mongoose";

const shopSchema = new mongoose.Schema(
  {
    mall: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mall",
      default: null, // null = independent shop (not inside any mall)
    },
    name: {
      type: String,
      required: [true, "Shop name is required"],
      trim: true,
      minlength: [2, "Shop name must be at least 2 characters"],
      maxlength: [100, "Shop name cannot exceed 100 characters"],
    },
    code: {
      type: String,
      required: [true, "Shop code is required"],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z0-9]{3,10}$/, "Shop code must be 3-10 letters/numbers"],
    },
    type: {
      type: String,
      enum: ["grocery", "clothing", "supermarket", "electronics", "general", "other"],
      default: "general",
    },
    address: {
      line1: { type: String, required: [true, "Address is required"], trim: true },
      city: { type: String, required: [true, "City is required"], trim: true },
      state: { type: String, required: [true, "State is required"], trim: true },
      pincode: {
        type: String,
        required: [true, "Pincode is required"],
        match: [/^[1-9][0-9]{5}$/, "Enter a valid 6-digit pincode"],
      },
    },
    contact: {
      phone: {
        type: String,
        match: [/^[6-9][0-9]{9}$/, "Enter a valid 10-digit mobile number"],
      },
      email: {
        type: String,
        lowercase: true,
        trim: true,
        match: [/^\S+@\S+\.\S+$/, "Enter a valid email"],
      },
    },
    gst: {
      isRegistered: { type: Boolean, default: false },
      gstin: {
        type: String,
        uppercase: true,
        trim: true,
        match: [
          /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
          "Enter a valid 15-character GSTIN",
        ],
      },
      stateCode: {
        type: String,
        match: [/^[0-9]{2}$/, "State code must be 2 digits (e.g. 03 for Punjab)"],
      },
    },
    invoiceSettings: {
      prefix: {
        type: String,
        uppercase: true,
        trim: true,
        default: "INV",
        match: [/^[A-Z0-9]{2,6}$/, "Invoice prefix must be 2-6 letters/numbers"],
      },
      lastNumber: { type: Number, default: 0, min: 0 },
    },
    status: {
      type: String,
      enum: ["active", "inactive", "suspended"],
      default: "active",
    },
  },
  { timestamps: true }
);

// A registered shop must have GSTIN and state code
shopSchema.pre("validate", function () {
  if (this.gst?.isRegistered) {
    if (!this.gst.gstin) {
      this.invalidate("gst.gstin", "GSTIN is required for a GST-registered shop");
    }
    if (!this.gst.stateCode) {
      this.invalidate("gst.stateCode", "State code is required for a GST-registered shop");
    }
  }
});

// GSTIN must be unique, but only when it exists
shopSchema.index(
  { "gst.gstin": 1 },
  { unique: true, partialFilterExpression: { "gst.gstin": { $type: "string" } } }
);
shopSchema.index({ mall: 1, status: 1 });
shopSchema.index({ mall: 1, name: 1 });

const Shop = mongoose.model("Shop", shopSchema);

export default Shop;