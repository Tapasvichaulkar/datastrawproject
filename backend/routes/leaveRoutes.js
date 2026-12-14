
import express from "express";

import {
  getLeaves,
  createLeave,
  getLeave,
  updateLeave,
  deleteLeave,
} from "../controllers/leaveController.js";

const router = express.Router();

router.route("/")
  .get(getLeaves)
  .post(createLeave);

router.route("/:id")
  .get(getLeave)
  .put(updateLeave)
  .delete(deleteLeave);

export default router;
