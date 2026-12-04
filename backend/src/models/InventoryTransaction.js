import mongoose from "mongoose";

export const TXN_TYPES = {
  OPENING: "opening", // first stock entered with the product
  PURCHASE: "purchase", // restock from supplier
  SALE: "sale", // sold via POS or customer checkout
  RETURN: "return", // customer return or cancelled order
  DAMAGE: "damage", // damaged, expired or lost
  ADJUSTMENT: "adjustment", // manual correction after stock count
};

const POSITIVE_ONLY = [TXN_TYPES.OPENING, TXN_TYPES.PURCHASE, TXN_TYPES.RETURN];
const NEGATIVE_ONLY = [TXN_TYPES.SALE, TXN_TYPES.DAMAGE];

const wholeNumber = {
  validator: Number.isInteger,
  message: "{PATH} must be a whole number",
};

const inventoryTransactionSchema = new mongoose.Schema(
  {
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
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Variant is required"],
    },
    sku: { type: String, required: true, uppercase: true, trim: true }, // snapshot for history
    type: {
      type: String,
      enum: Object.values(TXN_TYPES),
      required: [true, "Transaction type is required"],
    },
    quantityChange: {
      type: Number,
      required: [true, "Quantity change is required"],
      validate: wholeNumber,
    }, // signed: +50 restock, -2 sale
    stockBefore: { type: Number, required: true, min: 0, validate: wholeNumber },
    stockAfter: { type: Number, required: true, min: 0, validate: wholeNumber },
    reason: { type: String, trim: true, maxlength: 200 },
    referenceType: { type: String, enum: ["order", "invoice", "manual"], default: "manual" },
    referenceId: { type: mongoose.Schema.Types.ObjectId },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

inventoryTransactionSchema.pre("validate", function () {
  const qty = this.quantityChange;

  if (qty === 0) {
    this.invalidate("quantityChange", "Quantity change cannot be zero");
  }
  if (POSITIVE_ONLY.includes(this.type) && qty < 0) {
    this.invalidate("quantityChange", `${this.type} must increase stock (positive quantity)`);
  }
  if (NEGATIVE_ONLY.includes(this.type) && qty > 0) {
    this.invalidate("quantityChange", `${this.type} must decrease stock (negative quantity)`);
  }
  if (
    Number.isFinite(qty) &&
    Number.isFinite(this.stockBefore) &&
    Number.isFinite(this.stockAfter) &&
    this.stockBefore + qty !== this.stockAfter
  ) {
    this.invalidate("stockAfter", "stockAfter must equal stockBefore + quantityChange");
  }
  if (this.type === TXN_TYPES.SALE && !this.referenceId) {
    this.invalidate("referenceId", "A sale must be linked to an order or invoice");
  }
});

// ---- Append-only ledger: no edits, no deletes ----
inventoryTransactionSchema.pre("save", function () {
  if (!this.isNew) {
    throw new Error("Inventory transactions cannot be modified");
  }
});

const blocked = [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "replaceOne",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
];
inventoryTransactionSchema.pre(blocked, function () {
  throw new Error("Inventory transactions are append-only (create a correction entry instead)");
});

// Same order cannot deduct the same variant twice (duplicate checkout protection)
inventoryTransactionSchema.index(
  { referenceType: 1, referenceId: 1, variantId: 1, type: 1 },
  { unique: true, partialFilterExpression: { referenceId: { $exists: true } } }
);
inventoryTransactionSchema.index({ shop: 1, variantId: 1, createdAt: -1 });
inventoryTransactionSchema.index({ shop: 1, createdAt: -1 });
inventoryTransactionSchema.index({ shop: 1, type: 1, createdAt: -1 });

const InventoryTransaction = mongoose.model("InventoryTransaction", inventoryTransactionSchema);

export default InventoryTransaction;