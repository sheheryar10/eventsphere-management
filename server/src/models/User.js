import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const staffSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    role: { type: String, trim: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    role: {
      type: String,
      enum: ["admin", "exhibitor", "attendee"],
      default: "attendee",
    },
    phone: { type: String, trim: true, default: "" },
    isVerified: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    verificationToken: { type: String, select: false },
    verificationTokenExpiry: { type: Date, select: false },
    verificationSentAt: { type: Date, default: null },
    verifiedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    company: {
      name: { type: String, trim: true, default: "" },
      category: { type: String, trim: true, default: "" },
      description: { type: String, trim: true, default: "" },
      logoUrl: { type: String, trim: true, default: "" },
      website: { type: String, trim: true, default: "" },
      products: { type: [String], default: [] },
      staff: { type: [staffSchema], default: [] },
    },
    resetToken: { type: String, select: false },
    resetTokenExpiry: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.index({ verificationToken: 1 });
userSchema.index({ role: 1, isVerified: 1 });

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = function (entered) {
  return bcrypt.compare(entered, this.password);
};

userSchema.methods.toPublic = function () {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    phone: this.phone,
    isVerified: this.isVerified,
    isBlocked: this.isBlocked,
    verifiedAt: this.verifiedAt,
    lastLoginAt: this.lastLoginAt,
    company: this.company,
    createdAt: this.createdAt,
  };
};

userSchema.methods.toDirectory = function () {
  return {
    _id: this._id,
    name: this.name,
    role: this.role,
    isVerified: this.isVerified,
    company: {
      name: this.company?.name,
      category: this.company?.category,
      description: this.company?.description,
      logoUrl: this.company?.logoUrl,
      website: this.company?.website,
      products: this.company?.products || [],
    },
  };
};

const User = mongoose.model("User", userSchema);
export default User;
