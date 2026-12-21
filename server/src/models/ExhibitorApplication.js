import mongoose from "mongoose";

const applicationSchema = new mongoose.Schema(
  {
    expo: { type: mongoose.Schema.Types.ObjectId, ref: "Expo", required: true, index: true },
    exhibitor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    companyName: { type: String, required: [true, "Company name is required"], trim: true },
    description: { type: String, default: "", trim: true },
    productsServices: { type: String, default: "", trim: true },
    website: { type: String, default: "", trim: true },
    documents: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    adminNote: { type: String, default: "" },
    booth: { type: mongoose.Schema.Types.ObjectId, ref: "Booth", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

applicationSchema.index({ expo: 1, exhibitor: 1 }, { unique: true });

const ExhibitorApplication = mongoose.model("ExhibitorApplication", applicationSchema);
export default ExhibitorApplication;
