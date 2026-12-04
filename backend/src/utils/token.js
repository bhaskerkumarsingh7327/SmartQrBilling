import jwt from "jsonwebtoken";

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET is missing or too short (use at least 32 characters)");
  }
  return secret;
};

// Only the user id goes inside the token. Role is read from the database on every request.
export const signToken = (userId) =>
  jwt.sign({ id: String(userId) }, getSecret(), {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// Throws JsonWebTokenError or TokenExpiredError (our error handler already converts them to 401)
export const verifyToken = (token) =>
  jwt.verify(token, getSecret(), { algorithms: ["HS256"] });