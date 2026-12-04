import mongoose from "mongoose";
import crypto from "crypto";

// No 0, O, 1, I so printed labels are easy to read (32 characters)
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const QR_STATUS = {
  ACTIVE: "active",
  DEACTIVATED: "deactivated",
  REPLACED: "replaced",
};

export const generateQRCode = () => {
  const bytes = crypto.randomBytes(8);
  let code = "QR";
  for (const byte of bytes) {
    code += ALPHABET[byte % ALPHABET.length]; // 256 % 32 === 0, so no bias
  }
  return code;
};

const productQRCodeSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      unique: true,
      immutable: true, // a printed QR must never change its code
      match: [/^QR[A-HJ-NP-Z2-9]{8}$/, "Invalid QR code format"],
    },
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: [true, "Shop is required"],
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId, // _id of the variant inside Product.variants
      required: [true, "Variant is required"],
    },
    status: {
      type: String,
      enum: Object.values(QR_STATUS),
      default: QR_STATUS.ACTIVE,
    },
    replacedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductQRCode",
      default: null,
    },
    deactivatedAt: { type: Date },
    deactivationReason: { type: String, trim: true, maxlength: 200 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    scanCount: { type: Number, default: 0, min: 0 },
    lastScannedAt: { type: Date },
  },
  { timestamps: true }
);

// Generate the code automatically if it was not given
productQRCodeSchema.pre("validate", function () {
  if (!this.code) {
    this.code = generateQRCode();
  }
});

// Only ONE active QR per variant
productQRCodeSchema.index(
  { variantId: 1 },
  { unique: true, partialFilterExpression: { status: QR_STATUS.ACTIVE } }
);
productQRCodeSchema.index({ shop: 1, product: 1 });
productQRCodeSchema.index({ shop: 1, status: 1 });

const ProductQRCode = mongoose.model("ProductQRCode", productQRCodeSchema);

export default ProductQRCode;