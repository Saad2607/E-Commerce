const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

        orderItems: [
            {
                product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
                name: String,
                qty: Number,
                price: Number,
                image: String,
            },
        ],

        shippingAddress: {
            address: String,
            city: String,
            postalCode: String,
            country: String,
            phone: String,
        },

        paymentMethod: String,

        razorpayOrderId: String,

        totalPrice: Number,

        isPaid: { type: Boolean, default: false },
        paidAt: Date,

        isDelivered: { type: Boolean, default: false },
        deliveredAt: Date,

        status: {
            type: String,
            enum: ["Pending", "Shipped", "Out for Delivery", "Delivered"],
            default: "Pending",
        },

        paymentResult: {
            id: String,
            status: String,
            update_time: String,
            email_address: String,
        },

        // Extended Logistics & Delivery Partner System
        deliveryPartner: {
            partnerId: { type: mongoose.Schema.Types.ObjectId, ref: "DeliveryPartner" },
            assignedAt: Date,
            acceptedAt: Date,
            pickedUpAt: Date,
            outForDeliveryAt: Date,
            deliveredAt: Date,
            failedAt: Date,
        },

        deliveryStatus: {
            type: String,
            enum: [
                "unassigned",
                "assigned",
                "accepted",
                "pickup_pending",
                "picked_up",
                "out_for_delivery",
                "delivered",
                "failed",
                "cancelled",
            ],
            default: "unassigned",
        },

        deliveryAttempts: {
            type: Number,
            default: 0,
        },

        deliveryNotes: {
            type: String,
            default: "",
        },

        driverPayout: {
            type: Number,
            default: 50,
        },

        deliveryFailureReason: {
            type: String,
            default: "",
        },

        // Cryptographically hashed delivery confirmation OTP
        deliveryOtpHash: {
            type: String,
        },

        deliveryOtpExpiresAt: {
            type: Date,
        },

        deliveryOtpAttempts: {
            type: Number,
            default: 0,
        },

        otpVerifiedAt: {
            type: Date,
        },

        proofOfDelivery: {
            notes: String,
            signatureUrl: String,
            photoUrl: String,
        },

        estimatedDeliveryDate: {
            type: Date,
        },

        deliveryTimeline: [
            {
                status: { type: String, required: true },
                changedBy: { type: String, default: "System" },
                changedByRole: { type: String, default: "system" },
                timestamp: { type: Date, default: Date.now },
                note: { type: String, default: "" },
            },
        ],
    },
    { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
