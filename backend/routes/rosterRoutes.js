
import express from "express";

import {
  getRosters,
  getRoster,
  generateRoster,
  updateRosterEntry,
  validateRoster,
  getCoverage,
  publishRoster,
} from "../controllers/rosterController.js";

const router = express.Router();

router.get("/", getRosters);
router.post("/generate", generateRoster);

router.get("/:id", getRoster);
router.patch("/:id/entries", updateRosterEntry);
router.post("/:id/validate", validateRoster);
router.get("/:id/coverage", getCoverage);
router.post("/:id/publish", publishRoster);

export default router;
