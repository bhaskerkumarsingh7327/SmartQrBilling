import mongoose from "mongoose";
import ApiError from "../utils/ApiError.js";

// Usage: router.get("/:id", validateObjectId("id"), controller)
const validateObjectId = (...names) => (req, res, next) => {
  for (const name of names) {
    if (!mongoose.isValidObjectId(req.params[name])) {
      throw new ApiError(400, `Invalid ${name}`);
    }
  }
  next();
};

export default validateObjectId;