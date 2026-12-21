import mongoose from "mongoose";

const registrationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    expo: { type: mongoose.Schema.Types.ObjectId, ref: "Expo", required: true, index: true },
    session: { type: mongoose.Schema.Types.ObjectId, ref: "Session", default: null },
    type: { type: String, enum: ["expo", "session"], default: "expo" },
    status: { type: String, enum: ["confirmed", "cancelled"], default: "confirmed" },
  },
  { timestamps: true }
);

registrationSchema.index({ user: 1, expo: 1, session: 1 }, { unique: true });

const Registration = mongoose.model("Registration", registrationSchema);
export default Registration;
