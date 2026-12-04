import mongoose from "mongoose";

const isWholeNumber = {
  validator: Number.isInteger,
  message: "{PATH} must be a whole number (store money in paise)",
};

const variantSchema = new mongoose.Schema({
  sku: {
    type: String,
    required: [true, "SKU is required"],
    uppercase: true,
    trim: true,
    maxlength: 40,
  },
  attributes: {
    size: { type: String, trim: true },
    colour: { type: String, trim: true },
    model: { type: String, trim: true },
  },
  price: {
    type: Number, // in paise: Rs 499.50 = 49950
    required: [true, "Price is required"],
    min: [0, "Price cannot be negative"],
    validate: isWholeNumber,
  },
  stock: {
    type: Number,
    default: 0,
    min: [0, "Stock cannot be negative"],
    validate: isWholeNumber,
  },
  lowStockThreshold: {
    type: Number,
    default: 5,
    min: 0,
    validate: isWholeNumber,
  },
  isActive: { type: Boolean, default: true },
});

const productSchema = new mongoose.Schema(
  {
    shop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: [true, "Shop is required"],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
      minlength: [2, "Product name must be at least 2 characters"],
      maxlength: [120, "Product name cannot exceed 120 characters"],
    },
    description: { type: String, trim: true, maxlength: 2000 },
    brand: { type: String, trim: true, maxlength: 60 },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String },
      },
    ],
    hsnCode: {
      type: String,
      trim: true,
      match: [/^[0-9]{4,8}$/, "HSN code must be 4 to 8 digits"],
    },
    gstRate: {
      type: Number,
      default: 0,
      min: [0, "GST rate cannot be negative"],
      max: [40, "GST rate looks too high"],
    },
    taxInclusive: { type: Boolean, default: true }, // is the price already including GST?
    variants: {
      type: [variantSchema],
      validate: [(v) => v.length > 0, "At least one variant is required"],
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Same SKU twice inside one product is not allowed
productSchema.pre("validate", function () {
  const skus = this.variants.map((v) => v.sku);
  if (new Set(skus).size !== skus.length) {
    this.invalidate("variants", "Duplicate SKU inside the same product");
  }
});

// SKU unique per shop (two different shops may reuse the same SKU)
productSchema.index({ shop: 1, "variants.sku": 1 }, { unique: true });
productSchema.index({ shop: 1, category: 1, isActive: 1 });
productSchema.index({ shop: 1, name: 1 });
productSchema.index({ name: "text", brand: "text" });

const Product = mongoose.model("Product", productSchema);

export default Product;