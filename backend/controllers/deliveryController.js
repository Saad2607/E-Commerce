const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const DeliveryPartner = require("../models/DeliveryPartner");
const Order = require("../models/Order");
const { sendEmail } = require("../utils/emailService");
const { createOtpChallenge } = require("../utils/otpService");
const {
    otpEmailTemplate,
    deliveryOutForDeliveryTemplate,
    deliveryCompletedCustomerTemplate,
    deliveryFailedCustomerTemplate,
} = require("../utils/emailTemplates");

const getOtpSecret = () => {
    return process.env.OTP_HASH_SECRET || process.env.JWT_SECRET || "default_quickkart_otp_secret_key";
};

const hashDeliveryOtp = (orderId, otp) => {
    const payload = `delivery-confirm:${orderId.toString()}:${String(otp).trim()}`;
    return crypto.createHmac("sha256", getOtpSecret()).update(payload).digest("hex");
};

const generateToken = (id, purpose = "access", expiresIn = "30d") => {
    return jwt.sign({ id, purpose }, process.env.JWT_SECRET, { expiresIn });
};

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

/**
 * @route   POST /api/delivery/register
 * @desc    Register a new delivery partner account (pending admin approval)
 * @access  Public
 */
exports.registerDeliveryPartner = async (req, res) => {
    try {
        const {
            fullName,
            email,
            phone,
            password,
            address,
            city,
            state,
            pincode,
            vehicleType,
            vehicleNumber,
            governmentId,
        } = req.body;

        if (!fullName || !email || !phone || !password || !address || !city || !state || !pincode || !vehicleNumber) {
            return res.status(400).json({ msg: "Please provide all required registration fields." });
        }

        if (password.length < 6) {
            return res.status(400).json({ msg: "Password must be at least 6 characters long." });
        }

        const normalizedEmail = normalizeEmail(email);
        const existingUser = await User.findOne({ email: normalizedEmail });

        let user;

        if (existingUser) {
            if (existingUser.isVerified !== false) {
                return res.status(400).json({
                    msg: "An account with this email already exists. Please log in or use another email.",
                });
            }
            // Update unverified record
            existingUser.name = fullName.trim();
            existingUser.password = password;
            existingUser.role = "delivery_partner";
            existingUser.isAdmin = false;
            user = await existingUser.save();
        } else {
            user = await User.create({
                name: fullName.trim(),
                email: normalizedEmail,
                password,
                role: "delivery_partner",
                isAdmin: false,
                isVerified: false,
            });
        }

        // Upsert delivery partner profile
        await DeliveryPartner.findOneAndUpdate(
            { user: user._id },
            {
                user: user._id,
                fullName: fullName.trim(),
                email: normalizedEmail,
                phone: phone.trim(),
                address: address.trim(),
                city: city.trim(),
                state: state.trim(),
                pincode: pincode.trim(),
                vehicleType: vehicleType || "Bike",
                vehicleNumber: vehicleNumber.trim().toUpperCase(),
                governmentId: (governmentId || "").trim(),
                accountStatus: "pending",
                availabilityStatus: "offline",
                isVerified: false,
            },
            { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
        );

        // Generate and send registration OTP
        let challenge;
        try {
            challenge = await createOtpChallenge({
                identifier: normalizedEmail,
                purpose: "register",
                userId: user._id,
                ip: req.ip,
                userAgent: req.headers["user-agent"],
            });

            await sendEmail(
                normalizedEmail,
                "Verify Your QuickKart Delivery Agent Email 🔐",
                otpEmailTemplate({
                    otp: challenge.otp,
                    purpose: "register",
                    expiryMinutes: parseInt(process.env.OTP_TTL_MINUTES, 10) || 5,
                })
            );
        } catch (emailErr) {
            console.error("Delivery partner registration email error:", emailErr.message);
            const statusCode = emailErr.statusCode || 500;
            return res.status(statusCode).json({
                msg: emailErr.message || "Failed to send verification email. Please try again.",
                email: normalizedEmail,
                canRetry: true,
                cooldownRemaining: emailErr.cooldownRemaining,
            });
        }

        return res.status(201).json({
            msg: "Registration initiated! Please enter the 6-digit OTP sent to your email to verify your account. Once verified, your profile will be reviewed by admin for activation.",
            email: normalizedEmail,
            requiresVerification: true,
            cooldownSeconds: challenge.cooldownSeconds,
        });
    } catch (err) {
        console.error("Register delivery partner error:", err);
        return res.status(500).json({ msg: err.message || "Server error during registration." });
    }
};

/**
 * @route   POST /api/delivery/login
 * @desc    Authenticate delivery partner & check account status
 * @access  Public
 */
exports.loginDeliveryPartner = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ msg: "Email and password are required." });
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await User.findOne({ email: normalizedEmail });

        if (!user) {
            return res.status(400).json({ msg: "Invalid email or password." });
        }

        if (user.role !== "delivery_partner") {
            return res.status(403).json({
                msg: "Access denied. This portal is restricted to registered QuickKart delivery partners.",
            });
        }

        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            return res.status(400).json({ msg: "Invalid email or password." });
        }

        // Email verification check
        if (user.isVerified === false) {
            try {
                const challenge = await createOtpChallenge({
                    identifier: normalizedEmail,
                    purpose: "register",
                    userId: user._id,
                    ip: req.ip,
                });

                await sendEmail(
                    normalizedEmail,
                    "Verify Your QuickKart Delivery Agent Email 🔐",
                    otpEmailTemplate({
                        otp: challenge.otp,
                        purpose: "register",
                        expiryMinutes: parseInt(process.env.OTP_TTL_MINUTES, 10) || 5,
                    })
                );
            } catch (err) {
                console.warn("Unverified partner login OTP trigger:", err.message);
            }

            return res.status(403).json({
                msg: "Your email is not verified. A 6-digit verification code has been dispatched to your email.",
                requiresVerification: true,
                email: user.email,
            });
        }

        // Find Partner profile
        let partner = await DeliveryPartner.findOne({ user: user._id });

        if (!partner) {
            return res.status(404).json({ msg: "Delivery partner profile not found. Please contact logistics admin." });
        }

        // Account approval check
        if (partner.accountStatus === "pending") {
            return res.status(403).json({
                msg: "Your delivery partner account is currently pending admin verification. You will be activated once your profile and documents are approved.",
                isPendingApproval: true,
            });
        }

        if (partner.accountStatus === "suspended" || partner.accountStatus === "blocked") {
            return res.status(403).json({
                msg: `Your delivery partner account is currently ${partner.accountStatus}. Please contact QuickKart fleet support.`,
            });
        }

        return res.json({
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            isVerified: true,
            token: generateToken(user._id),
            partnerProfile: {
                _id: partner._id,
                fullName: partner.fullName,
                phone: partner.phone,
                vehicleType: partner.vehicleType,
                vehicleNumber: partner.vehicleNumber,
                city: partner.city,
                state: partner.state,
                availabilityStatus: partner.availabilityStatus,
                accountStatus: partner.accountStatus,
                rating: partner.rating,
                completedDeliveries: partner.completedDeliveries,
            },
        });
    } catch (err) {
        console.error("Login delivery partner error:", err);
        return res.status(500).json({ msg: err.message || "Server error during login." });
    }
};

/**
 * @route   GET /api/delivery/profile
 * @desc    Get current delivery partner's profile
 * @access  Private (Delivery Partner)
 */
exports.getDeliveryProfile = async (req, res) => {
    try {
        const partner = await DeliveryPartner.findOne({ user: req.user._id }).populate("user", "name email isVerified");
        if (!partner) {
            return res.status(404).json({ msg: "Delivery partner profile not found." });
        }
        const dbDelivered = await Order.countDocuments({
            "deliveryPartner.partnerId": partner._id,
            deliveryStatus: "delivered",
        });
        const completed = Math.max(partner.completedDeliveries || 0, dbDelivered);
        const totalEarnings = Math.max(partner.totalEarnings || 0, completed * 50);

        if ((partner.totalEarnings || 0) < totalEarnings || (partner.completedDeliveries || 0) < completed) {
            partner.totalEarnings = totalEarnings;
            partner.completedDeliveries = completed;
            await partner.save();
        }

        return res.json({
            ...partner.toObject(),
            totalEarnings,
            completedDeliveries: completed,
            payoutPerOrder: 50,
        });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   PUT /api/delivery/profile
 * @desc    Update permitted delivery partner details
 * @access  Private (Delivery Partner)
 */
exports.updateDeliveryProfile = async (req, res) => {
    try {
        const partner = req.partner;
        const { phone, address, city, state, pincode, vehicleType, vehicleNumber, profileImage } = req.body;

        if (phone) partner.phone = phone.trim();
        if (address) partner.address = address.trim();
        if (city) partner.city = city.trim();
        if (state) partner.state = state.trim();
        if (pincode) partner.pincode = pincode.trim();
        if (vehicleType) partner.vehicleType = vehicleType;
        if (vehicleNumber) partner.vehicleNumber = vehicleNumber.trim().toUpperCase();
        if (profileImage !== undefined) partner.profileImage = profileImage;

        await partner.save();
        return res.json({ msg: "Profile updated successfully.", partner });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   PATCH /api/delivery/status
 * @desc    Toggle availability status (online / offline)
 * @access  Private (Delivery Partner)
 */
exports.updateAvailabilityStatus = async (req, res) => {
    try {
        const availabilityStatus = req.body.availabilityStatus || req.body.status;

        if (!["online", "offline"].includes(availabilityStatus)) {
            return res.status(400).json({ msg: "Invalid availability status. Choose online or offline." });
        }

        const partner = req.partner;

        // Check if currently on delivery
        if (availabilityStatus === "offline" && partner.availabilityStatus === "on_delivery") {
            return res.status(400).json({
                msg: "Cannot go offline while an active doorstep delivery is in progress.",
            });
        }

        partner.availabilityStatus = availabilityStatus;
        await partner.save();

        return res.json({
            msg: `You are now ${availabilityStatus.toUpperCase()}!`,
            availabilityStatus: partner.availabilityStatus,
        });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   GET /api/delivery/orders
 * @desc    Get orders assigned to this delivery partner with tab filtering
 * @access  Private (Delivery Partner)
 */
exports.getAssignedOrders = async (req, res) => {
    try {
        const partnerId = req.partner._id;
        const { tab = "all" } = req.query;

        const query = { "deliveryPartner.partnerId": partnerId };

        if (tab === "new") {
            query.deliveryStatus = "assigned";
        } else if (tab === "accepted") {
            query.deliveryStatus = "accepted";
        } else if (tab === "pickup") {
            query.deliveryStatus = "pickup_pending";
        } else if (tab === "out_for_delivery") {
            query.deliveryStatus = { $in: ["picked_up", "out_for_delivery"] };
        } else if (tab === "delivered") {
            query.deliveryStatus = "delivered";
        } else if (tab === "failed") {
            query.deliveryStatus = "failed";
        }

        const orders = await Order.find(query)
            .populate("user", "name email")
            .populate("orderItems.product", "name price image")
            .sort({ createdAt: -1 });

        return res.json(orders);
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   GET /api/delivery/orders/:id
 * @desc    Get full order details for assigned delivery partner
 * @access  Private (Delivery Partner)
 */
exports.getOrderDetail = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate("user", "name email")
            .populate("orderItems.product");

        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        if (
            !order.deliveryPartner?.partnerId ||
            order.deliveryPartner.partnerId.toString() !== req.partner._id.toString()
        ) {
            return res.status(403).json({ msg: "Access restricted: This order is not assigned to your account." });
        }

        return res.json(order);
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/delivery/orders/:id/accept
 * @desc    Delivery partner accepts an assigned order
 * @access  Private (Delivery Partner)
 */
exports.acceptDelivery = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        if (
            !order.deliveryPartner?.partnerId ||
            order.deliveryPartner.partnerId.toString() !== req.partner._id.toString()
        ) {
            return res.status(403).json({ msg: "This order is not assigned to you." });
        }

        if (req.partner.availabilityStatus === "offline") {
            return res.status(400).json({
                msg: "You are currently offline. Please toggle duty to ONLINE before accepting delivery assignments.",
            });
        }

        if (order.deliveryStatus !== "assigned") {
            return res.status(400).json({ msg: `Order cannot be accepted from '${order.deliveryStatus}' status.` });
        }

        order.deliveryStatus = "accepted";
        order.deliveryPartner.acceptedAt = new Date();
        order.deliveryTimeline.push({
            status: "accepted",
            changedBy: req.partner.fullName,
            changedByRole: "delivery_partner",
            timestamp: new Date(),
            note: "Delivery assignment accepted by agent.",
        });

        await order.save();
        return res.json({ msg: "Order accepted. Ready for pickup.", order });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/delivery/orders/:id/reject
 * @desc    Delivery partner rejects assignment; returns order to unassigned pool
 * @access  Private (Delivery Partner)
 */
exports.rejectDelivery = async (req, res) => {
    try {
        const { reason } = req.body;
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        if (
            !order.deliveryPartner?.partnerId ||
            order.deliveryPartner.partnerId.toString() !== req.partner._id.toString()
        ) {
            return res.status(403).json({ msg: "This order is not assigned to you." });
        }

        if (order.deliveryStatus !== "assigned") {
            return res.status(400).json({ msg: "Only newly assigned orders can be rejected." });
        }

        order.deliveryStatus = "unassigned";
        order.deliveryPartner.partnerId = null;
        order.deliveryTimeline.push({
            status: "rejected",
            changedBy: req.partner.fullName,
            changedByRole: "delivery_partner",
            timestamp: new Date(),
            note: `Assignment declined by agent: ${reason || "Partner unavailable"}`,
        });

        await order.save();

        req.partner.cancelledDeliveries = (req.partner.cancelledDeliveries || 0) + 1;
        await req.partner.save();

        return res.json({ msg: "Order assignment declined.", order });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/delivery/orders/:id/pickup
 * @desc    Delivery partner confirms pickup of package from hub/warehouse
 * @access  Private (Delivery Partner)
 */
exports.confirmPickup = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        if (
            !order.deliveryPartner?.partnerId ||
            order.deliveryPartner.partnerId.toString() !== req.partner._id.toString()
        ) {
            return res.status(403).json({ msg: "This order is not assigned to you." });
        }

        if (req.partner.availabilityStatus === "offline") {
            return res.status(400).json({
                msg: "You are currently offline. Please toggle duty to ONLINE before confirming package pickup.",
            });
        }

        if (order.deliveryStatus !== "accepted" && order.deliveryStatus !== "pickup_pending") {
            return res.status(400).json({
                msg: `Invalid transition: Pickup requires 'accepted' status (currently '${order.deliveryStatus}').`,
            });
        }

        order.deliveryStatus = "picked_up";
        order.status = "Shipped";
        order.deliveryPartner.pickedUpAt = new Date();
        order.deliveryTimeline.push({
            status: "picked_up",
            changedBy: req.partner.fullName,
            changedByRole: "delivery_partner",
            timestamp: new Date(),
            note: "Package physically inspected and picked up by delivery agent.",
        });

        await order.save();
        return res.json({ msg: "Package pickup confirmed. Ready for departure.", order });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/delivery/orders/:id/start
 * @desc    Delivery partner starts doorstep transit -> marks 'out_for_delivery' & issues customer OTP
 * @access  Private (Delivery Partner)
 */
exports.startDelivery = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id).populate("user", "name email");

        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        if (
            !order.deliveryPartner?.partnerId ||
            order.deliveryPartner.partnerId.toString() !== req.partner._id.toString()
        ) {
            return res.status(403).json({ msg: "This order is not assigned to you." });
        }

        if (req.partner.availabilityStatus === "offline") {
            return res.status(400).json({
                msg: "You are currently offline. Please toggle duty to ONLINE before departing for doorstep delivery.",
            });
        }

        if (order.deliveryStatus !== "picked_up") {
            return res.status(400).json({
                msg: `Package must be picked up before starting doorstep delivery (currently '${order.deliveryStatus}').`,
            });
        }

        // Generate cryptographically secure 6-digit delivery OTP
        const rawOtp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = hashDeliveryOtp(order._id, rawOtp);

        order.deliveryStatus = "out_for_delivery";
        order.status = "Out for Delivery";
        order.deliveryPartner.outForDeliveryAt = new Date();
        order.deliveryOtpHash = otpHash;
        order.deliveryOtpExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours valid
        order.deliveryOtpAttempts = 0;

        order.deliveryTimeline.push({
            status: "out_for_delivery",
            changedBy: req.partner.fullName,
            changedByRole: "delivery_partner",
            timestamp: new Date(),
            note: "Agent is en route for doorstep delivery. Customer verification OTP generated.",
        });

        await order.save();

        // Update partner availability to on_delivery
        req.partner.availabilityStatus = "on_delivery";
        await req.partner.save();

        // Dispatch OTP to customer's registered email
        if (order.user?.email) {
            try {
                await sendEmail(
                    order.user.email,
                    `Your QuickKart Delivery OTP 📦 — Order #${order._id.toString().slice(-6)}`,
                    deliveryOutForDeliveryTemplate(order, order.user, req.partner, rawOtp)
                );
            } catch (emailErr) {
                console.error("Out for delivery OTP email delivery error:", emailErr.message);
            }
        }

        return res.json({
            msg: "Out for delivery initiated! Secure verification code has been dispatched to customer.",
            order,
        });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/delivery/orders/:id/verify-delivery
 * @desc    Verify customer 6-digit OTP & mark order delivered
 * @access  Private (Delivery Partner)
 */
exports.verifyDeliveryOtp = async (req, res) => {
    try {
        const { otp } = req.body;
        const cleanedOtp = String(otp || "").trim();

        if (!cleanedOtp || !/^\d{6}$/.test(cleanedOtp)) {
            return res.status(400).json({ msg: "Please enter a valid 6-digit numeric OTP code." });
        }

        const order = await Order.findById(req.params.id).populate("user", "name email");

        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        if (
            !order.deliveryPartner?.partnerId ||
            order.deliveryPartner.partnerId.toString() !== req.partner._id.toString()
        ) {
            return res.status(403).json({ msg: "This order is not assigned to you." });
        }

        if (order.deliveryStatus !== "out_for_delivery") {
            return res.status(400).json({
                msg: `Order is not in 'out_for_delivery' state (currently '${order.deliveryStatus}').`,
            });
        }

        if (!order.deliveryOtpHash) {
            return res.status(400).json({ msg: "No active delivery OTP found for this order." });
        }

        // Check expiration
        if (order.deliveryOtpExpiresAt && new Date() > new Date(order.deliveryOtpExpiresAt)) {
            return res.status(400).json({ msg: "Delivery OTP has expired. Please contact dispatch." });
        }

        // Check attempts limit (max 5)
        const attempts = order.deliveryOtpAttempts || 0;
        if (attempts >= 5) {
            return res.status(400).json({
                msg: "Maximum delivery OTP verification attempts exceeded. Please contact admin.",
            });
        }

        // Timing-safe HMAC comparison
        const computedHash = hashDeliveryOtp(order._id, cleanedOtp);
        const expectedBuffer = Buffer.from(computedHash, "hex");
        const storedBuffer = Buffer.from(order.deliveryOtpHash, "hex");

        const isMatch =
            expectedBuffer.length === storedBuffer.length &&
            crypto.timingSafeEqual(expectedBuffer, storedBuffer);

        if (!isMatch) {
            order.deliveryOtpAttempts = attempts + 1;
            await order.save();
            const remaining = Math.max(0, 5 - order.deliveryOtpAttempts);
            return res.status(400).json({
                msg: `Incorrect delivery OTP. ${remaining} ${remaining === 1 ? "attempt" : "attempts"} remaining.`,
                remainingAttempts: remaining,
            });
        }

        // Successfully verified!
        const now = new Date();
        order.deliveryOtpHash = null; // Invalidate OTP to prevent replay
        order.otpVerifiedAt = now;
        order.deliveryStatus = "delivered";
        order.status = "Delivered";
        order.isDelivered = true;
        order.deliveredAt = now;
        order.deliveryPartner.deliveredAt = now;

        // If Cash on Delivery, mark settled upon verified delivery
        const isCod =
            order.paymentMethod === "Cash on Delivery" ||
            order.paymentMethod === "COD" ||
            order.paymentMethod?.toLowerCase().includes("cod");
        if (isCod) {
            order.isPaid = true;
            order.paidAt = now;
        }

        order.deliveryTimeline.push({
            status: "delivered",
            changedBy: req.partner.fullName,
            changedByRole: "delivery_partner",
            timestamp: now,
            note: `Successfully delivered and confirmed via customer OTP.${isCod ? ` Cash of ₹${order.totalPrice} collected.` : ""}`,
        });

        await order.save();

        // Update partner metrics & add 50 rupees delivery charge/income per order
        const DELIVERY_PAYOUT = 50;
        order.driverPayout = DELIVERY_PAYOUT;
        req.partner.completedDeliveries = (req.partner.completedDeliveries || 0) + 1;
        req.partner.totalDeliveries = (req.partner.totalDeliveries || 0) + 1;
        req.partner.totalEarnings = (req.partner.totalEarnings || 0) + DELIVERY_PAYOUT;
        req.partner.availabilityStatus = "online";
        await req.partner.save();

        // Dispatch delivery completed email to customer
        if (order.user?.email) {
            try {
                await sendEmail(
                    order.user.email,
                    `Delivered! Your QuickKart Order #${order._id.toString().slice(-6)} 🎉`,
                    deliveryCompletedCustomerTemplate(order, order.user)
                );
            } catch (emailErr) {
                console.error("Delivered confirmation email error:", emailErr.message);
            }
        }

        return res.json({
            msg: "Order successfully delivered! Customer OTP verified.",
            order,
        });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/delivery/orders/:id/fail
 * @desc    Record failed delivery attempt with categorized reason
 * @access  Private (Delivery Partner)
 */
exports.markDeliveryFailed = async (req, res) => {
    try {
        const { reason, notes } = req.body;

        const validReasons = [
            "Customer unavailable",
            "Incorrect address",
            "Customer requested reschedule",
            "Phone unreachable",
            "Delivery refused",
            "Other",
        ];

        if (!reason || !validReasons.includes(reason)) {
            return res.status(400).json({
                msg: `Please select a valid failure reason: ${validReasons.join(", ")}`,
            });
        }

        const order = await Order.findById(req.params.id).populate("user", "name email");

        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        if (
            !order.deliveryPartner?.partnerId ||
            order.deliveryPartner.partnerId.toString() !== req.partner._id.toString()
        ) {
            return res.status(403).json({ msg: "This order is not assigned to you." });
        }

        if (order.deliveryStatus !== "out_for_delivery" && order.deliveryStatus !== "picked_up") {
            return res.status(400).json({
                msg: `Cannot mark delivery failed from '${order.deliveryStatus}' status.`,
            });
        }

        const now = new Date();
        order.deliveryStatus = "failed";
        order.deliveryFailureReason = reason;
        order.deliveryNotes = notes || "";
        order.deliveryPartner.failedAt = now;
        order.deliveryAttempts = (order.deliveryAttempts || 0) + 1;

        order.deliveryTimeline.push({
            status: "failed",
            changedBy: req.partner.fullName,
            changedByRole: "delivery_partner",
            timestamp: now,
            note: `Delivery attempt failed: ${reason}. Notes: ${notes || "None"}`,
        });

        await order.save();

        req.partner.failedDeliveries = (req.partner.failedDeliveries || 0) + 1;
        req.partner.availabilityStatus = "online";
        await req.partner.save();

        // Notify customer regarding failed attempt
        if (order.user?.email) {
            try {
                await sendEmail(
                    order.user.email,
                    `Delivery Attempt Update — QuickKart Order #${order._id.toString().slice(-6)}`,
                    deliveryFailedCustomerTemplate(order, order.user, reason, notes)
                );
            } catch (emailErr) {
                console.error("Delivery failure email notice error:", emailErr.message);
            }
        }

        return res.json({
            msg: "Delivery failure recorded. Admin dispatch has been alerted to review or reschedule.",
            order,
        });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   GET /api/delivery/stats
 * @desc    Get delivery agent dashboard summary metrics
 * @access  Private (Delivery Partner)
 */
exports.getDeliveryStats = async (req, res) => {
    try {
        const partnerId = req.partner._id;
        const now = new Date();
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

        const [
            todayAssigned,
            pendingOrders,
            pickedUpOrders,
            outForDeliveryOrders,
            deliveredToday,
            totalDelivered,
            totalFailed,
        ] = await Promise.all([
            Order.countDocuments({
                "deliveryPartner.partnerId": partnerId,
                "deliveryPartner.assignedAt": { $gte: startOfDay },
            }),
            Order.countDocuments({
                "deliveryPartner.partnerId": partnerId,
                deliveryStatus: "assigned",
            }),
            Order.countDocuments({
                "deliveryPartner.partnerId": partnerId,
                deliveryStatus: { $in: ["accepted", "pickup_pending", "picked_up"] },
            }),
            Order.countDocuments({
                "deliveryPartner.partnerId": partnerId,
                deliveryStatus: "out_for_delivery",
            }),
            Order.countDocuments({
                "deliveryPartner.partnerId": partnerId,
                deliveryStatus: "delivered",
                "deliveryPartner.deliveredAt": { $gte: startOfDay },
            }),
            Order.countDocuments({
                "deliveryPartner.partnerId": partnerId,
                deliveryStatus: "delivered",
            }),
            Order.countDocuments({
                "deliveryPartner.partnerId": partnerId,
                deliveryStatus: "failed",
            }),
        ]);

        const DELIVERY_CHARGE_PER_ORDER = 50;
        const totalDeliveredCount = totalDelivered || 0;
        const todayDeliveredCount = deliveredToday || 0;
        const todayEarnings = todayDeliveredCount * DELIVERY_CHARGE_PER_ORDER;

        // Guaranteed lifetime earnings: at least totalDeliveredCount * 50 and at least todayEarnings
        const lifetimeEarnings = Math.max(
            req.partner.totalEarnings || 0,
            totalDeliveredCount * DELIVERY_CHARGE_PER_ORDER,
            todayEarnings
        );

        // Auto-heal / synchronize partner's stored earnings & completed count in MongoDB
        if (
            (req.partner.totalEarnings || 0) < lifetimeEarnings ||
            (req.partner.completedDeliveries || 0) < totalDeliveredCount
        ) {
            req.partner.totalEarnings = lifetimeEarnings;
            if ((req.partner.completedDeliveries || 0) < totalDeliveredCount) {
                req.partner.completedDeliveries = totalDeliveredCount;
            }
            await req.partner.save();
        }

        return res.json({
            todayAssigned,
            pendingOrders,
            pickedUpOrders,
            outForDeliveryOrders,
            deliveredToday: todayDeliveredCount,
            totalDelivered: totalDeliveredCount,
            totalFailed,
            availabilityStatus: req.partner.availabilityStatus,
            accountStatus: req.partner.accountStatus,
            rating: req.partner.rating,
            vehicleType: req.partner.vehicleType,
            vehicleNumber: req.partner.vehicleNumber,
            // 💰 50 Rupees Delivery Charge Income
            payoutPerOrder: DELIVERY_CHARGE_PER_ORDER,
            todayEarnings,
            totalEarnings: lifetimeEarnings,
        });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   GET /api/delivery/notifications
 * @desc    Get partner notifications
 * @access  Private (Delivery Partner)
 */
exports.getNotifications = async (req, res) => {
    try {
        const partner = await DeliveryPartner.findById(req.partner._id).select("notifications");
        return res.json((partner?.notifications || []).reverse());
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   PUT /api/delivery/notifications/read-all
 * @desc    Mark all partner notifications as read
 * @access  Private (Delivery Partner)
 */
exports.markAllNotificationsRead = async (req, res) => {
    try {
        const partner = req.partner;
        if (partner.notifications && partner.notifications.length > 0) {
            let modified = false;
            partner.notifications.forEach((n) => {
                if (!n.read) {
                    n.read = true;
                    modified = true;
                }
            });
            if (modified) {
                await partner.save();
            }
        }
        return res.json({ success: true, msg: "All notifications marked as read." });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   PUT /api/delivery/notifications/:id/read
 * @desc    Mark partner notification as read
 * @access  Private (Delivery Partner)
 */
exports.markNotificationRead = async (req, res) => {
    try {
        const partner = req.partner;
        const notif = partner.notifications.id(req.params.id);
        if (notif) {
            notif.read = true;
            await partner.save();
        }
        return res.json({ success: true });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};
