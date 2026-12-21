import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    expo: { type: mongoose.Schema.Types.ObjectId, ref: "Expo", required: true, index: true },
    title: { type: String, required: [true, "Session title is required"], trim: true },
    description: { type: String, default: "", trim: true },
    speaker: { type: String, default: "", trim: true },
    speakerTitle: { type: String, default: "", trim: true },
    topic: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    startTime: { type: Date, required: [true, "Start time is required"] },
    endTime: { type: Date, required: [true, "End time is required"] },
    capacity: { type: Number, default: 0, min: 0 },
    registeredCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

const Session = mongoose.model("Session", sessionSchema);
export default Session;
