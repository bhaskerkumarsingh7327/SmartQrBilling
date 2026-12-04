import mongoose from "mongoose";
import bcrypt from "bcrypt";

export const ROLES = {
  SUPER_ADMIN: "super_admin",
  MALL_ADMIN: "mall_admin",
  SHOPKEEPER: "shopkeeper",
  CUSTOMER: "customer",
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [80, "Name cannot exceed 80 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Enter a valid email"],
    },
    phone: {
      type: String,
      trim: true,
      match: [/^[6-9][0-9]{9}$/, "Enter a valid 10-digit mobile number"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false, // never returned in queries unless asked explicitly
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.CUSTOMER,
    },
    mall: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mall",
      default: null, // only for mall_admin
    },
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      default: null, // only for shopkeeper
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date },
  },
  { timestamps: true }
);

// Role-based assignment rules
userSchema.pre("validate", function () {
  if (this.role === ROLES.MALL_ADMIN && !this.mall) {
    this.invalidate("mall", "Mall is required for a mall admin");
  }
  if (this.role === ROLES.SHOPKEEPER && !this.shop) {
    this.invalidate("shop", "Shop is required for a shopkeeper");
  }
  if (this.role === ROLES.CUSTOMER && (this.mall || this.shop)) {
    this.invalidate("role", "A customer cannot be assigned to a mall or shop");
  }
});

// Hash the password only when it is new or changed
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

// Safety net: password never leaks in JSON responses
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

// Phone must be unique, but only when provided
userSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: "string" } } }
);
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ shop: 1 });
userSchema.index({ mall: 1 });

const User = mongoose.model("User", userSchema);

export default User;