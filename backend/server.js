
import "dotenv/config";

import express from "express";
import cors from "cors";

import connectDB from "./config/db.js";

import employeeRoutes from "./routes/employeeRoutes.js";
import rosterRoutes from "./routes/rosterRoutes.js";
import leaveRoutes from "./routes/leaveRoutes.js";
import settingRoutes from "./routes/settingRoutes.js";
import resourceRoutes from "./routes/resourceRoutes.js";
import holidayRoutes from "./routes/holidayRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";

import errorMiddleware from "./middleware/errorMiddleware.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get("/", (req, res) => {
  res.status(200).json({
    name: "DataStraw Smart Roster Management System API",
    status: "success",
    message: "Backend server is running",
  });
});

// API routes
app.use("/api/employees", employeeRoutes);
app.use("/api/rosters", rosterRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api", settingRoutes);
app.use("/api/resources", resourceRoutes);
app.use("/api/holidays", holidayRoutes);
app.use("/api/notifications", notificationRoutes);
// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.originalUrl}`,
  });
});

// Global error handler (must be last)
app.use(errorMiddleware);

// Server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error.message);
    process.exit(1);
  }
};

startServer();
