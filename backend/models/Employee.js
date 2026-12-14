
import mongoose from "mongoose";

const employeeSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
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

    skills: {
      type: [String],
      default: [],
    },

    employmentType: {
      type: String,
      enum: ["Full-time", "Part-time", "Contract"],
      default: "Full-time",
    },

    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },

    weeklyOffs: {
      type: [Number],
      default: [0, 1],
    },

    maxConsecutiveWorkDays: {
      type: Number,
      default: 6,
    },

    shiftPreference: {
      type: String,
      enum: ["Any", "Morning", "Afternoon", "Night"],
      default: "Any",
    },
  },
  { timestamps: true }
);

const Employee = mongoose.model("Employee", employeeSchema);

export default Employee;
