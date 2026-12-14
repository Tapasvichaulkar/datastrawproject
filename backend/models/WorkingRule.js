import mongoose from "mongoose";

const workingRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    brand: { type: mongoose.Schema.Types.ObjectId, ref: "Brand", default: null },
    process: { type: mongoose.Schema.Types.ObjectId, ref: "Process", default: null },
    pod: { type: mongoose.Schema.Types.ObjectId, ref: "Pod", default: null },
    minimumStaff: { type: Number, required: true, min: 0, default: 1 },

    // Overrides minimumStaff on some weekdays, e.g. { "1": 2 } for Mondays
    minimumStaffByDay: { type: Map, of: Number, default: {} },

    // false = closed on public holidays
    operatesOnHolidays: { type: Boolean, default: true },

    maximumStaff: { type: Number, min: 1, default: null },
    requiredSkills: { type: [String], default: [] },
    allowedShifts: {
      type: [String],
      enum: ["Morning", "Afternoon", "Night", "General"],
      default: ["Morning", "General", "Night"],
    },
    workingDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    startTime: { type: String, default: "09:00" },
    endTime: { type: String, default: "18:00" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const WorkingRule = mongoose.model("WorkingRule", workingRuleSchema);

export default WorkingRule;