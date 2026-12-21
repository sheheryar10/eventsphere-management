import mongoose from "mongoose";

const feedbackSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    expo: { type: mongoose.Schema.Types.ObjectId, ref: "Expo", default: null },
    type: { type: String, enum: ["suggestion", "issue", "question"], default: "suggestion" },
    subject: { type: String, required: [true, "Subject is required"], trim: true },
    message: { type: String, required: [true, "Message is required"], trim: true },
    status: { type: String, enum: ["open", "in-progress", "resolved"], default: "open" },
    adminReply: { type: String, default: "" },
  },
  { timestamps: true }
);

const Feedback = mongoose.model("Feedback", feedbackSchema);
export default Feedback;
