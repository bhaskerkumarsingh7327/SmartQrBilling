import ApiError from "../utils/ApiError.js";

// Usage: router.post("/x", validate(schema), controller)
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join(".") || "body",
      message: i.message,
    }));
    return next(new ApiError(400, "Validation failed", details));
  }
  req.body = result.data; // cleaned data (trimmed, lowercased)
  next();
};

export default validate;