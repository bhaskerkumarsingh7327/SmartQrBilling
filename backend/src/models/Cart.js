import mongoose from "mongoose";

const CART_EXPIRY_DAYS = 7;
const MAX_ITEMS = 50;
const MAX_QUANTITY = 99;

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId, // _id of the variant inside Product.variants
      required: [true, "Variant is required"],
    },
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [1, "Quantity must be at least 1"],
      max: [MAX_QUANTITY, `Quantity cannot exceed ${MAX_QUANTITY}`],
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be a whole number",
      },
    },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false } // variantId already identifies the item inside a cart
);

const cartSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer is required"],
    },
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: [true, "Shop is required"],
    },
    items: {
      type: [cartItemSchema],
      validate: [
        (items) => items.length <= MAX_ITEMS,
        `A cart cannot have more than ${MAX_ITEMS} different items`,
      ],
    },
    couponCode: { type: String, uppercase: true, trim: true }, // only the code, discount is calculated by backend
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + CART_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

// The same variant must appear only once (increase quantity instead)
cartSchema.pre("validate", function () {
  const ids = this.items.map((i) => String(i.variantId));
  if (new Set(ids).size !== ids.length) {
    this.invalidate("items", "The same variant is added twice, increase its quantity instead");
  }
});

// Every change keeps the cart alive for 7 more days
cartSchema.pre("save", function () {
  this.expiresAt = new Date(Date.now() + CART_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
});

// One cart per customer per shop
cartSchema.index({ customer: 1, shop: 1 }, { unique: true });
// TTL: MongoDB deletes the cart automatically after expiresAt
cartSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
cartSchema.index({ shop: 1 });

const Cart = mongoose.model("Cart", cartSchema);

export default Cart;