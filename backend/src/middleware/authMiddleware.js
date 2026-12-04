import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { verifyToken } from "../utils/token.js";

export const protect = async (req, res, next) => {
  // 1. Token must come as "Authorization: Bearer <token>"
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "Please login to continue");
  }
  const token = header.split(" ")[1];

  // 2. Verify signature and expiry (errors become 401 in our error handler)
  const payload = verifyToken(token);

  // 3. Read the user fresh from the database (role and isActive can change)
  const user = await User.findById(payload.id);
  if (!user) {
    throw new ApiError(401, "User no longer exists");
  }
  if (!user.isActive) {
    throw new ApiError(403, "Your account is disabled, contact support");
  }

  // 4. Token issued before a password change is no longer valid
  if (user.passwordChangedAt) {
    const changedAt = Math.floor(user.passwordChangedAt.getTime() / 1000);
    if (payload.iat < changedAt) {
      throw new ApiError(401, "Password was changed, please login again");
    }
  }

  req.user = user;
  next();
};

// Usage: router.get("/x", protect, authorize("super_admin", "mall_admin"), controller)
export const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    throw new ApiError(401, "Please login to continue");
  }
  if (!allowedRoles.includes(req.user.role)) {
    throw new ApiError(403, "You do not have permission to do this");
  }
  next();
};