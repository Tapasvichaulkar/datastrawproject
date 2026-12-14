import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    month: { type: String, required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
    date: { type: Date },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model("Notification", notificationSchema);