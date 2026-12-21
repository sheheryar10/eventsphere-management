import mongoose from "mongoose";

const boothViewSchema = new mongoose.Schema(
  {
    booth: { type: mongoose.Schema.Types.ObjectId, ref: "Booth", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true }
);

// One view per unique visitor per booth (keeps booth traffic analytics honest)
boothViewSchema.index({ booth: 1, user: 1 }, { unique: true });

const BoothView = mongoose.model("BoothView", boothViewSchema);
export default BoothView;
