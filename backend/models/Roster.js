
import mongoose from "mongoose";

const rosterSchema = new mongoose.Schema(
  {
    month: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },

    entries: [
      {
        employee: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Employee",
          required: true,
        },

        date: {
          type: Date,
          required: true,
        },

        shift: {
          type: String,
          default: "OFF",
        },

        brand: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Brand",
        },

        process: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Process",
        },

        pod: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Pod",
        },

        source: {
          type: String,
          enum: ["Generated", "Manual"],
          default: "Generated",
        },
      },
    ],

    conflicts: [
      {
        code: String,

        severity: {
          type: String,
          enum: ["critical", "warning", "info"],
        },

        message: String,
        date: Date,

        employee: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Employee",
        },
      },
    ],

    generatedAt: {
      type: Date,
      default: Date.now,
    },

    status: {
      type: String,
      enum: ["Draft", "Validated", "Published"],
      default: "Draft",
    },
  },
  { timestamps: true }
);

const Roster = mongoose.model("Roster", rosterSchema);

export default Roster;
