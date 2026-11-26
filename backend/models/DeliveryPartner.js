const mongoose = require("mongoose");

const deliveryPartnerSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },
        fullName: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        phone: {
            type: String,
            required: true,
            trim: true,
        },
        profileImage: {
            type: String,
            default: "",
        },
        address: {
            type: String,
            required: true,
            trim: true,
        },
        city: {
            type: String,
            required: true,
            trim: true,
        },
        state: {
            type: String,
            required: true,
            trim: true,
        },
        pincode: {
            type: String,
            required: true,
            trim: true,
        },
        vehicleType: {
            type: String,
            enum: ["Bike", "Scooter", "Electric Vehicle", "Van", "Bicycle", "Other"],
            default: "Bike",
        },
        vehicleNumber: {
            type: String,
            required: true,
            trim: true,
        },
        governmentId: {
            type: String,
            trim: true,
            default: "",
        },
        availabilityStatus: {
            type: String,
            enum: ["online", "offline", "on_delivery"],
            default: "offline",
        },
        accountStatus: {
            type: String,
            enum: ["pending", "active", "suspended", "blocked"],
            default: "pending",
        },
        isVerified: {
            type: Boolean,
            default: false,
        },
        totalDeliveries: {
            type: Number,
            default: 0,
        },
        completedDeliveries: {
            type: Number,
            default: 0,
        },
        totalEarnings: {
            type: Number,
            default: 0,
        },
        cancelledDeliveries: {
            type: Number,
            default: 0,
        },
        failedDeliveries: {
            type: Number,
            default: 0,
        },
        rating: {
            type: Number,
            default: 5.0,
            min: 1.0,
            max: 5.0,
        },
        ratingCount: {
            type: Number,
            default: 0,
        },
        notifications: [
            {
                title: { type: String, required: true },
                message: { type: String, required: true },
                orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
                read: { type: Boolean, default: false },
                createdAt: { type: Date, default: Date.now },
            },
        ],
    },
    { timestamps: true }
);

module.exports = mongoose.model("DeliveryPartner", deliveryPartnerSchema);
