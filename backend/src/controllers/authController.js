import User, { ROLES } from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { signToken } from "../utils/token.js";

// Dummy hash so login takes the same time whether the email exists or not
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO5Y8ZyT4rZ5uQ6mYk1sQ8j5Zl1e1m1uG";

export const register = async (req, res) => {
  const { name, email, phone, password } = req.body;

  const user = await User.create({
    name,
    email,
    phone,
    password,
    role: ROLES.CUSTOMER, // always customer, never taken from the request
  });

  const token = signToken(user._id);
  res.status(201).json({ success: true, token, user });
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+password");

  // Same work and same message for "no such email" and "wrong password"
  const passwordOk = user
    ? await user.comparePassword(password)
    : await User.prototype.comparePassword.call({ password: DUMMY_HASH }, password);

  if (!user || !passwordOk) {
    throw new ApiError(401, "Invalid email or password");
  }
  if (!user.isActive) {
    throw new ApiError(403, "Your account is disabled, contact support");
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const token = signToken(user._id);
  res.status(200).json({ success: true, token, user });
};
export const getMe = async (req, res) => {
  res.status(200).json({ success: true, user: req.user });
};

export const updateMe = async (req, res) => {
  const { name, phone } = req.body;

  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  await req.user.save();

  res.status(200).json({ success: true, user: req.user });
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  // req.user was loaded without the password, so read it again
  const user = await User.findById(req.user._id).select("+password");

  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError(401, "Current password is incorrect");
  }

  user.password = newPassword; // pre("save") hashes it and sets passwordChangedAt
  await user.save();

  // Old tokens are now invalid, so give the user a fresh one
  const token = signToken(user._id);
  res.status(200).json({ success: true, message: "Password changed", token });
};