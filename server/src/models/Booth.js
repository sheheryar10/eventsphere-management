import mongoose from "mongoose";

const boothStaffSchema = new mongoose.Schema(
  { name: { type: String, trim: true }, role: { type: String, trim: true } },
  { _id: false }
);

const boothSchema = new mongoose.Schema(
  {
    expo: { type: mongoose.Schema.Types.ObjectId, ref: "Expo", required: true, index: true },
    number: { type: String, required: true, trim: true },
    hall: { type: String, default: "Hall A", trim: true },
    size: { type: String, enum: ["small", "medium", "large"], default: "medium" },
    price: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["available", "reserved", "allocated"],
      default: "available",
    },
    exhibitor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    description: { type: String, default: "" },
    products: { type: [String], default: [] },
    staff: { type: [boothStaffSchema], default: [] },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

boothSchema.index({ expo: 1, number: 1 }, { unique: true });

const Booth = mongoose.model("Booth", boothSchema);
export default Booth;
