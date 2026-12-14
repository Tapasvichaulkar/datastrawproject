import express from "express";
import WorkingRule from "../models/WorkingRule.js";

const router = express.Router();

// Wrap async handlers so errors reach the error middleware
const handle = (fn) => (req, res, next) => fn(req, res).catch(next);

const notFound = (res, what) =>
  res.status(404).json({ success: false, message: `${what} not found` });

// WORKING RULES
router.get("/working-rules", handle(async (req, res) => {
  const rules = await WorkingRule.find()
    .populate("brand process pod")
    .sort({ createdAt: -1 });
  res.json({ success: true, count: rules.length, data: rules });
}));

router.post("/working-rules", handle(async (req, res) => {
  const rule = await WorkingRule.create(req.body);
  res.status(201).json({ success: true, data: rule });
}));

router.put("/working-rules/:id", handle(async (req, res) => {
  const rule = await WorkingRule.findByIdAndUpdate(req.params.id, req.body, {
    returnDocument: "after",
    runValidators: true,
  }).populate("brand process pod");
  if (!rule) return notFound(res, "Working rule");
  res.json({ success: true, data: rule });
}));

router.delete("/working-rules/:id", handle(async (req, res) => {
  const rule = await WorkingRule.findByIdAndDelete(req.params.id);
  if (!rule) return notFound(res, "Working rule");
  res.json({ success: true });
}));

export default router;