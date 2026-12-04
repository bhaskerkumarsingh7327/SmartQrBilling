 import "dotenv/config";
import mongoose from "mongoose";
import User, { ROLES } from "../src/models/User.js";

const { SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD } = process.env;

if (!SUPER_ADMIN_NAME || !SUPER_ADMIN_EMAIL || !SUPER_ADMIN_PASSWORD) {
  console.error("Set SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in .env");
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);

const existing = await User.findOne({ role: ROLES.SUPER_ADMIN });
if (existing) {
  console.log(`A super admin already exists: ${existing.email}. Nothing created.`);
} else {
  const admin = await User.create({
    name: SUPER_ADMIN_NAME,
    email: SUPER_ADMIN_EMAIL,
    password: SUPER_ADMIN_PASSWORD,
    role: ROLES.SUPER_ADMIN,
  });
  console.log(`Super admin created: ${admin.email}`);
}

await mongoose.disconnect();