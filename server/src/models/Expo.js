import mongoose from "mongoose";

const expoSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, "Title is required"], trim: true },
    description: { type: String, default: "", trim: true },
    theme: { type: String, default: "", trim: true },
    location: { type: String, required: [true, "Location is required"], trim: true },
    startDate: { type: Date, required: [true, "Start date is required"] },
    endDate: { type: Date, required: [true, "End date is required"] },
    coverImage: { type: String, default: "" },
    status: {
      type: String,
      enum: ["draft", "published", "ongoing", "completed", "cancelled"],
      default: "draft",
    },
    registrationOpen: { type: Boolean, default: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

const Expo = mongoose.model("Expo", expoSchema);
export default Expo;
