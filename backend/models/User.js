const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
    {
        name: {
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
        password: {
            type: String,
            required: true,
        },
        role: {
            type: String,
            enum: ["customer", "admin", "delivery_partner"],
            default: "customer",
        },
        isVerified: {
            type: Boolean,
            default: false,
        },
        passwordChangedAt: {
            type: Date,
        },
        resetPasswordToken: String,
        resetPasswordExpire: Date,
        isAdmin: {
            type: Boolean,
            default: false,
        },
        wishlist: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Product",
            },
        ],
        cart: [
            {
                product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
                qty: { type: Number, default: 1 },
            },
        ],
    },
    { timestamps: true }
);

userSchema.pre("save", async function () {
    // Keep role and isAdmin synchronized
    if (this.isAdmin && this.role !== "admin") {
        this.role = "admin";
    } else if (this.role === "admin") {
        this.isAdmin = true;
    }

    if (!this.isModified("password")) return;

    if (!this.isNew) {
        this.passwordChangedAt = new Date();
    }

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);
