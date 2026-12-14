
import express from "express";

// Import all models before registering routes
import Brand from "../models/Brand.js";
import Process from "../models/Process.js";
import Pod from "../models/Pod.js";
import Assignment from "../models/Assignment.js";

// Also register referenced models used by populate
import Employee from "../models/Employee.js";

const router = express.Router();

function createCrudRoutes(path, Model, populateFields = []) {

  // GET ALL
  router.get(`/${path}`, async (req, res, next) => {
    try {
      let query = Model.find();

      for (const field of populateFields) {
        query = query.populate(field);
      }

      const records = await query.sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: records.length,
        data: records,
      });
    } catch (error) {
      next(error);
    }
  });

  // CREATE
  router.post(`/${path}`, async (req, res, next) => {
    try {
      const record = await Model.create(req.body);

      return res.status(201).json({
        success: true,
        message: "Record created successfully",
        data: record,
      });
    } catch (error) {
      next(error);
    }
  });

  // UPDATE
  router.put(`/${path}/:id`, async (req, res, next) => {
    try {
      const record = await Model.findByIdAndUpdate(
        req.params.id,
        req.body,
        {
          new: true,
          runValidators: true,
        }
      );

      if (!record) {
        return res.status(404).json({
          success: false,
          message: "Record not found",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Record updated successfully",
        data: record,
      });
    } catch (error) {
      next(error);
    }
  });

  // DELETE
  router.delete(`/${path}/:id`, async (req, res, next) => {
    try {
      const record = await Model.findByIdAndDelete(req.params.id);

      if (!record) {
        return res.status(404).json({
          success: false,
          message: "Record not found",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Record deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  });
}

// Register routes
createCrudRoutes("brands", Brand);

createCrudRoutes("processes", Process, [
  "brand",
]);

createCrudRoutes("pods", Pod, [
  "process",
]);

createCrudRoutes("assignments", Assignment, [
  "employee",
  "brand",
  "process",
  "pod",
]);

export default router;
