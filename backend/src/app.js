import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import authRoutes from "./routes/authRoutes.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";
import mallRoutes from "./routes/mallRoutes.js";
import shopRoutes from "./routes/shopRoutes.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: "10kb" }));
app.use(morgan("dev"));

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Smart QR Billing API is running",
  });
});

// Must stay at the bottom, after all routes
app.use("/api/auth", authRoutes);
app.use("/api/malls", mallRoutes);
app.use("/api/shops", shopRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;