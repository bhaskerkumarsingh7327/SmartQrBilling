import mongoose from "mongoose";

const MAX_ADDRESSES = 5;

const addressSchema = new mongoose.Schema({
  label: { type: String, enum: ["home", "work", "other"], default: "home" },
  name: { type: String, trim: true, maxlength: 80 },
  phone: {
    type: String,
    match: [/^[6-9][0-9]{9}$/, "Enter a valid 10-digit mobile number"],
  },
  line1: { type: String, required: [true, "Address is required"], trim: true, maxlength: 150 },
  city: { type: String, required: [true, "City is required"], trim: true },
  state: { type: String, required: [true, "State is required"], trim: true },
  stateCode: {
    type: String,
    required: [true, "State code is required"],
    match: [/^[0-9]{2}$/, "State code must be 2 digits (e.g. 03 for Punjab)"],
  },
  pincode: {
    type: String,
    required: [true, "Pincode is required"],
    match: [/^[1-9][0-9]{5}$/, "Enter a valid 6-digit pincode"],
  },
  isDefault: { type: Boolean, default: false },
});

const customerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      immutable: true,
    },
    addresses: {
      type: [addressSchema],
      validate: [
        (list) => list.length <= MAX_ADDRESSES,
        `You can save at most ${MAX_ADDRESSES} addresses`,
      ],
    },
    // Optional, for business customers who want GSTIN on the invoice
    gstin: {
      type: String,
      uppercase: true,
      trim: true,
      match: [
        /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
        "Enter a valid 15-character GSTIN",
      ],
    },
    businessName: { type: String, trim: true, maxlength: 100 },
    preferences: {
      emailInvoices: { type: Boolean, default: true },
      smsAlerts: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

customerProfileSchema.pre("validate", function () {
  const defaults = this.addresses.filter((a) => a.isDefault);

  if (defaults.length > 1) {
    this.invalidate("addresses", "Only one address can be the default");
  }
  // First address becomes the default automatically
  if (this.addresses.length > 0 && defaults.length === 0) {
    this.addresses[0].isDefault = true;
  }
  if (this.gstin && !this.businessName) {
    this.invalidate("businessName", "Business name is required when GSTIN is given");
  }
});

// One profile per user
customerProfileSchema.index({ user: 1 }, { unique: true });

const CustomerProfile = mongoose.model("CustomerProfile", customerProfileSchema);

export default CustomerProfile;