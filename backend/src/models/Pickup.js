const mongoose = require("mongoose");

const journeyStepSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    detail: { type: String, required: true },
    timeLabel: { type: String, default: "" },
    status: {
      type: String,
      enum: ["done", "active", "pending"],
      default: "pending",
    },
    tone: {
      type: String,
      enum: ["green", "blue", "red"],
      default: "green",
    },
    badge: { type: String, default: "" },
  },
  { _id: false }
);

const geoPointSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false }
);

const pickupSchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: true, unique: true, trim: true },
    donorName: { type: String, required: true, trim: true },
    itemLabel: { type: String, required: true, trim: true },
    weightKg: { type: Number, required: true, min: 0 },
    // True for pickups made before donors gave a weight: weightKg was guessed
    // from the unit and shouldn't be shown as a real figure
    weightEstimated: { type: Boolean, default: false },
    // What the receiver claimed, as the donor described it ("10 boxes")
    itemQuantity: { type: Number, default: null },
    itemUnit: { type: String, default: "", trim: true },
    // How many people this share feeds, from the donor; null when not given
    servings: { type: Number, default: null },
    // Copied from the donation, so the driver and receiver see them too
    allergens: { type: [String], default: undefined },
    allergensDeclared: { type: Boolean, default: false },
    keepCold: { type: Boolean, default: false },
    distanceKm: { type: Number, default: 0, min: 0 },
    locationLabel: { type: String, default: "", trim: true },
    recipientLabel: { type: String, default: "", trim: true },
    pickupLocation: { type: geoPointSchema, default: null },
    dropoffLocation: { type: geoPointSchema, default: null },
    driverLocation: { type: geoPointSchema, default: null },
    // When driverLocation was last reported, so a stale position is not shown as live
    driverLocationAt: { type: Date, default: null },
    // Typed addresses, for directions when a map point is missing or approximate
    pickupAddress: { type: String, default: "", trim: true },
    dropoffAddress: { type: String, default: "", trim: true },
    // True when the address could not be found and the map point is only a guess
    pickupApproximate: { type: Boolean, default: false },
    dropoffApproximate: { type: Boolean, default: false },
    assignedAt: { type: Date, default: null },
    collectedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    expiresAt: { type: Date },
    // Copied from the donation and claim: when the food can be collected and
    // the latest the receiver can take it in
    pickupFrom: { type: Date, default: null },
    pickupUntil: { type: Date, default: null },
    receiveUntil: { type: Date, default: null },
    // Handover codes: the donor reads pickupCode to the driver at collection,
    // the receiver reads dropoffCode at delivery. Never sent to the driver.
    // Pickups made before codes existed have none and use the GPS check instead.
    pickupCode: { type: String, default: null, select: false },
    dropoffCode: { type: String, default: null, select: false },
    codeAttempts: { type: Number, default: 0, select: false },
    codeLockedUntil: { type: Date, default: null, select: false },
    // driver: a volunteer delivers it. self: the receiver collects it from the
    // donor, so it never goes on the drivers' board and has no driver leg
    mode: { type: String, enum: ["driver", "self"], default: "driver" },
    // Why a delivery ended without being delivered, for the people involved
    closedReason: { type: String, default: "", trim: true },
    status: {
      type: String,
      // available -> assigned (driver heading to the donor) -> in_transit
      // (food collected, heading to the receiver) -> completed.
      // expired: the food passed its expiry before it was delivered.
      enum: ["available", "assigned", "in_transit", "completed", "cancelled", "expired"],
      default: "available",
      index: true,
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
      default: null,
      index: true,
    },
    donationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Donation",
      default: null,
      index: true,
    },
    // The receiver claim this delivery fulfils (one pickup per claim)
    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DonationClaim",
      default: null,
      index: true,
    },
    etaMinutes: { type: Number, default: 15 },
    journey: { type: [journeyStepSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Pickup", pickupSchema);
