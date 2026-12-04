import mongoose from "mongoose";

export const PAYMENT_METHODS = {
  CASH: "cash",
  UPI: "upi",
  CARD: "card",
  ONLINE: "online", // payment gateway (later extension)
};

export const PAYMENT_RECORD_STATUS = {
  PENDING: "pending",
  SUCCESS: "success",
  FAILED: "failed",
  REFUNDED: "refunded",
};

export const VERIFICATION_SOURCES = {
  CASHIER: "cashier",
  GATEWAY: "gateway",
  ADMIN: "admin",
};

const wholeNumber = {
  validator: Number.isInteger,
  message: "{PATH} must be a whole number (store money in paise)",
};

const paymentSchema = new mongoose.Schema(
  {
    shop: { type: mongoose.Schema.Types.ObjectId, ref: "Shop", required: [true, "Shop is required"], immutable: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: [true, "Order is required"], immutable: true },
    method: { type: String, enum: Object.values(PAYMENT_METHODS), required: [true, "Payment method is required"], immutable: true },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [1, "Amount must be at least 1 paisa"],
      validate: wholeNumber,
      immutable: true,
    }, // paise
    amountTendered: { type: Number, min: 0, validate: wholeNumber }, // cash given by the customer (paise)

    status: { type: String, enum: Object.values(PAYMENT_RECORD_STATUS), default: PAYMENT_RECORD_STATUS.PENDING },

    // UPI ref number / card approval code
    reference: { type: String, uppercase: true, trim: true, maxlength: 60 },
    cardLast4: { type: String, match: [/^[0-9]{4}$/, "Card last 4 digits only"] },

    // Online gateway (later extension)
    gatewayName: { type: String, trim: true },
    gatewayOrderId: { type: String, trim: true },
    gatewayPaymentId: { type: String, trim: true },

    // Who confirmed the money really arrived
    verificationSource: { type: String, enum: Object.values(VERIFICATION_SOURCES) },
    verifiedAt: { type: Date },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    failureReason: { type: String, trim: true, maxlength: 200 },
    refundedAt: { type: Date },
    refundReason: { type: String, trim: true, maxlength: 200 },
    refundedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    idempotencyKey: { type: String, trim: true, maxlength: 80, immutable: true },
  },
  { timestamps: true }
);

paymentSchema.pre("validate", function () {
  const { SUCCESS, REFUNDED } = PAYMENT_RECORD_STATUS;

  if (this.method !== PAYMENT_METHODS.CASH && this.amountTendered != null) {
    this.invalidate("amountTendered", "Amount tendered is only for cash payments");
  }
  if (this.method === PAYMENT_METHODS.CASH && this.amountTendered != null && this.amountTendered < this.amount) {
    this.invalidate("amountTendered", "Cash given is less than the amount");
  }

  if (this.status === SUCCESS) {
    if (!this.verificationSource) {
      this.invalidate("verificationSource", "A successful payment needs a verification source");
    }
    if (!this.verifiedAt) this.verifiedAt = new Date();

    if (this.method === PAYMENT_METHODS.CASH) {
      if (this.verificationSource === VERIFICATION_SOURCES.GATEWAY) {
        this.invalidate("verificationSource", "Cash payment cannot be verified by a gateway");
      }
    }
    if (this.method === PAYMENT_METHODS.UPI || this.method === PAYMENT_METHODS.CARD) {
      if (!this.reference) {
        this.invalidate("reference", `${this.method.toUpperCase()} payment needs a transaction reference`);
      }
    }
    if (this.method === PAYMENT_METHODS.ONLINE) {
      if (this.verificationSource !== VERIFICATION_SOURCES.GATEWAY) {
        this.invalidate("verificationSource", "Online payment can only be verified by the gateway");
      }
      if (!this.gatewayPaymentId) {
        this.invalidate("gatewayPaymentId", "Online payment needs a gateway payment ID");
      }
    }
    if (
      this.verificationSource !== VERIFICATION_SOURCES.GATEWAY &&
      !this.recordedBy
    ) {
      this.invalidate("recordedBy", "Record who confirmed this payment");
    }
  }

  if (this.status === REFUNDED) {
    if (!this.refundedAt) this.invalidate("refundedAt", "Refund date is required");
    if (!this.refundReason) this.invalidate("refundReason", "Refund reason is required");
  }
});

// Only ONE successful payment per order
paymentSchema.index(
  { order: 1 },
  { unique: true, partialFilterExpression: { status: PAYMENT_RECORD_STATUS.SUCCESS } }
);
// A successful UPI/card reference cannot be reused inside a shop
paymentSchema.index(
  { shop: 1, method: 1, reference: 1 },
  {
    unique: true,
    partialFilterExpression: { status: PAYMENT_RECORD_STATUS.SUCCESS, reference: { $type: "string" } },
  }
);
paymentSchema.index(
  { shop: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);
paymentSchema.index({ shop: 1, createdAt: -1 });
paymentSchema.index({ shop: 1, method: 1, status: 1 });

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;