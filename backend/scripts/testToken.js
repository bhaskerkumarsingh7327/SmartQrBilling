import "dotenv/config";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { signToken, verifyToken } from "../src/utils/token.js";

const userId = new mongoose.Types.ObjectId();
const token = signToken(userId);

console.log("1. Token has 3 parts:", token.split(".").length === 3);

const payload = verifyToken(token);
console.log("2. Same id back:", payload.id === String(userId), "| role in token:", payload.role);
console.log("3. Expires in days:", Math.round((payload.exp - payload.iat) / 86400));

const parts = token.split(".");
const tampered = `${parts[0]}.${Buffer.from(JSON.stringify({ id: "someoneelse" })).toString("base64url")}.${parts[2]}`;
try {
  verifyToken(tampered);
  console.log("4. Tampered token NOT blocked (problem)");
} catch (err) {
  console.log("4. Tampered token blocked:", err.name);
}

const forged = jwt.sign({ id: String(userId) }, "some-other-secret-that-is-long-enough-123");
try {
  verifyToken(forged);
  console.log("5. Wrong-secret token NOT blocked (problem)");
} catch (err) {
  console.log("5. Wrong-secret token blocked:", err.name);
}

const old = jwt.sign(
  { id: String(userId), iat: Math.floor(Date.now() / 1000) - 100 },
  process.env.JWT_SECRET,
  { expiresIn: 10 }
);
try {
  verifyToken(old);
  console.log("6. Expired token NOT blocked (problem)");
} catch (err) {
  console.log("6. Expired token blocked:", err.name);
}

const noneToken = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ id: "x" })).toString("base64url")}.`;
try {
  verifyToken(noneToken);
  console.log("7. alg:none token NOT blocked (problem)");
} catch (err) {
  console.log("7. alg:none token blocked:", err.name);
}