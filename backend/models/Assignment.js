import mongoose from "mongoose";

const ref = (model, required = true) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: model,
  required,
});

const assignmentSchema = new mongoose.Schema(
  {
    employee: ref("Employee"),
    brand: ref("Brand"),
    process: ref("Process"),
    pod: ref("Pod", false),
    shift: {
      type: String,
      enum: ["Morning", "Afternoon", "Night", "General"],
      default: "General",
    },
    effectiveFrom: {
      type: Date,
      required: true,
      // first day of the current month
      default: () => {
        const d = new Date();
        return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
      },
    },
    effectiveTo: { type: Date },
    weeklyHours: { type: Number, default: 40 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Assignment = mongoose.model("Assignment", assignmentSchema);

export default Assignment;