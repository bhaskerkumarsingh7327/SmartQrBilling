import mongoose from "mongoose";

const mallSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Mall name is required"],
      trim: true,
      minlength: [2, "Mall name must be at least 2 characters"],
      maxlength: [100, "Mall name cannot exceed 100 characters"],
    },
    code: {
      type: String,
      required: [true, "Mall code is required"],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z0-9]{3,10}$/, "Mall code must be 3-10 letters/numbers"],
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
    status: {
      type: String,
      enum: ["active", "inactive", "suspended"],
      default: "active",
    },
  },
  { timestamps: true }
);

mallSchema.index({ status: 1 });
mallSchema.index({ "address.city": 1, name: 1 });

const Mall = mongoose.model("Mall", mallSchema);

export default Mall;