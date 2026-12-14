
import mongoose from "mongoose";

const podSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    process: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Process",
      required: true,
    },

    leadName: {
      type: String,
      default: "",
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    status: {
      type: String,
      enum: ["Active", "Inactive", "Draft"],
      default: "Active",
      trim: true,
      set: (value) =>
        typeof value === "string"
          ? value.trim().toLowerCase().replace(/^./, (char) => char.toUpperCase())
          : value,
    },
  },
  {
    timestamps: true,
  }
);

const Pod =
  mongoose.models.Pod || mongoose.model("Pod", podSchema);

export default Pod;
