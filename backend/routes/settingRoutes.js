
import express from "express";
import WorkingRule from "../models/WorkingRule.js";

const router = express.Router();

// GET all working rules
router.get("/working-rules", async (req, res, next) => {
  try {
    const rules = await WorkingRule.find()
      .populate("brand process pod")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: rules.length,
      data: rules,
    });
  } catch (error) {
    next(error);
  }
});

// CREATE working rule
router.post("/working-rules", async (req, res, next) => {
  try {
    const rule = await WorkingRule.create(req.body);

    res.status(201).json({
      success: true,
      message: "Working rule created successfully",
      data: rule,
    });
  } catch (error) {
    next(error);
  }
});

// UPDATE working rule
router.put("/working-rules/:id", async (req, res, next) => {
  try {
    const rule = await WorkingRule.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    ).populate("brand process pod");

    if (!rule) {
      return res.status(404).json({
        success: false,
        message: "Working rule not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Working rule updated successfully",
      data: rule,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE working rule
router.delete("/working-rules/:id", async (req, res, next) => {
  try {
    const rule = await WorkingRule.findByIdAndDelete(req.params.id);

    if (!rule) {
      return res.status(404).json({
        success: false,
        message: "Working rule not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Working rule deleted successfully",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
