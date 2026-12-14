
import mongoose from "mongoose";

const brandSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    status: {
  type: String,
  enum: [
    "Active",
    "Inactive",
    "Draft",
    "active",
    "inactive",
    "draft",
  ],
  default: "Active",
  trim: true,
},
  },
  {
    timestamps: true,
  }
);

const Brand =
  mongoose.models.Brand ||
  mongoose.model("Brand", brandSchema);

export default Brand;
