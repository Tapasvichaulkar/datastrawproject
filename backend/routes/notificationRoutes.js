import express from "express";
import Notification from "../models/Notification.js";

const router = express.Router();

// GET latest notifications
router.get("/", async (req, res, next) => {
  try {
    const data = await Notification.find().sort({ createdAt: -1 }).limit(30).lean();
    const unread = await Notification.countDocuments({ read: false });
    res.json({ success: true, unread, data });
  } catch (error) {
    next(error);
  }
});

// Mark all as read
router.patch("/read", async (req, res, next) => {
  try {
    await Notification.updateMany({ read: false }, { read: true });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;