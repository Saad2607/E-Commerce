const User = require("../models/User");
const Order = require("../models/Order");
const Product = require("../models/Product");
const DeliveryPartner = require("../models/DeliveryPartner");
const { sendEmail } = require("../utils/emailService");
const {
    deliveryAssignedCustomerTemplate,
    deliveryAssignedPartnerTemplate,
    orderStatusTemplate,
} = require("../utils/emailTemplates");

exports.getDashboardStats = async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const totalOrders = await Order.countDocuments();
        const totalProducts = await Product.countDocuments();
        const totalDeliveryPartners = await DeliveryPartner.countDocuments();
        const activeDeliveryPartners = await DeliveryPartner.countDocuments({ accountStatus: "active" });

        const paidOrders = await Order.find({ isPaid: true }).select("totalPrice createdAt");
        const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);
        const paidOrdersCount = paidOrders.length;
        const pendingOrdersCount = await Order.countDocuments({ status: "Pending" });
        const averageOrderValue = paidOrdersCount > 0 ? Math.round(totalRevenue / paidOrdersCount) : 0;

        // 1. Chronological Sales & Order Trends (Last 7 Days)
        const allOrders = await Order.find().select("totalPrice isPaid status createdAt").sort({ createdAt: 1 });

        const dateMap = {};
        const now = new Date();
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const dateKey = d.toISOString().split("T")[0]; // YYYY-MM-DD
            const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
            dateMap[dateKey] = { date: label, revenue: 0, orders: 0 };
        }

        allOrders.forEach((o) => {
            if (o.createdAt) {
                const dateKey = new Date(o.createdAt).toISOString().split("T")[0];
                if (dateMap[dateKey]) {
                    dateMap[dateKey].orders += 1;
                    if (o.isPaid) {
                        dateMap[dateKey].revenue += (o.totalPrice || 0);
                    }
                } else {
                    const label = new Date(o.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
                    dateMap[dateKey] = {
                        date: label,
                        orders: 1,
                        revenue: o.isPaid ? (o.totalPrice || 0) : 0,
                    };
                }
            }
        });

        const salesTrends = Object.entries(dateMap)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([, val]) => val);

        // 2. Order Status Breakdown
        const statusMap = {
            Pending: 0,
            Shipped: 0,
            "Out for Delivery": 0,
            Delivered: 0,
        };

        allOrders.forEach((o) => {
            const st = o.status || "Pending";
            if (statusMap[st] !== undefined) {
                statusMap[st] += 1;
            } else {
                statusMap[st] = 1;
            }
        });

        const statusBreakdown = [
            { name: "Pending", count: statusMap.Pending, color: "#f59e0b" },
            { name: "Shipped", count: statusMap.Shipped, color: "#3b82f6" },
            { name: "Out for Delivery", count: statusMap["Out for Delivery"], color: "#a855f7" },
            { name: "Delivered", count: statusMap.Delivered, color: "#10b981" },
        ];

        // 3. Category Inventory & Distribution Breakdown
        const categories = await Product.aggregate([
            { $group: { _id: "$category", count: { $sum: 1 }, avgPrice: { $avg: "$price" } } },
            { $sort: { count: -1 } },
        ]);

        const categoryBreakdown = categories.map((c) => ({
            category: c._id || "General",
            count: c.count,
            avgPrice: Math.round(c.avgPrice || 0),
        }));

        // 4. Top Rated Products
        const topProducts = await Product.find().sort({ rating: -1, numReviews: -1 }).limit(5);

        // 5. Recent 5 Orders (Newest on top)
        const recentOrders = await Order.find()
            .populate("user", "name email")
            .populate("deliveryPartner.partnerId", "fullName phone vehicleNumber")
            .sort({ createdAt: -1 })
            .limit(5);

        res.json({
            totalUsers,
            totalOrders,
            totalProducts,
            totalDeliveryPartners,
            activeDeliveryPartners,
            totalRevenue,
            paidOrdersCount,
            pendingOrdersCount,
            averageOrderValue,
            salesTrends,
            statusBreakdown,
            categoryBreakdown,
            topProducts,
            recentOrders,
        });
    } catch (error) {
        res.status(500).json({ msg: error.message });
    }
};

/**
 * @route   GET /api/admin/delivery-partners
 * @desc    Get all delivery partners with workload metrics & filters
 * @access  Private (Admin)
 */
exports.getDeliveryPartners = async (req, res) => {
    try {
        const { search = "", status = "all", availability = "all" } = req.query;

        const query = {};

        if (status !== "all") {
            query.accountStatus = status;
        }

        if (availability !== "all") {
            query.availabilityStatus = availability;
        }

        if (search) {
            const regex = new RegExp(search.trim(), "i");
            query.$or = [
                { fullName: regex },
                { email: regex },
                { phone: regex },
                { city: regex },
                { vehicleNumber: regex },
            ];
        }

        const partners = await DeliveryPartner.find(query).sort({ createdAt: -1 });

        // Calculate real-time active delivery workload for each partner
        const partnersWithWorkload = await Promise.all(
            partners.map(async (partner) => {
                const activeOrdersCount = await Order.countDocuments({
                    "deliveryPartner.partnerId": partner._id,
                    deliveryStatus: {
                        $in: ["assigned", "accepted", "pickup_pending", "picked_up", "out_for_delivery"],
                    },
                });

                return {
                    ...partner.toObject(),
                    activeWorkload: activeOrdersCount,
                };
            })
        );

        return res.json(partnersWithWorkload);
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   GET /api/admin/delivery-partners/:id
 * @desc    Get delivery partner profile with complete delivery history
 * @access  Private (Admin)
 */
exports.getDeliveryPartnerById = async (req, res) => {
    try {
        const partner = await DeliveryPartner.findById(req.params.id).populate("user", "name email isVerified");

        if (!partner) {
            return res.status(404).json({ msg: "Delivery partner not found." });
        }

        const orders = await Order.find({ "deliveryPartner.partnerId": partner._id })
            .populate("user", "name email")
            .sort({ createdAt: -1 })
            .limit(30);

        const activeWorkload = await Order.countDocuments({
            "deliveryPartner.partnerId": partner._id,
            deliveryStatus: {
                $in: ["assigned", "accepted", "pickup_pending", "picked_up", "out_for_delivery"],
            },
        });

        return res.json({
            ...partner.toObject(),
            activeWorkload,
            assignedOrders: orders,
        });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   PATCH /api/admin/delivery-partners/:id/status
 * @desc    Update partner account status (approve, suspend, activate, block)
 * @access  Private (Admin)
 */
exports.updateDeliveryPartnerStatus = async (req, res) => {
    try {
        const { accountStatus, isVerified } = req.body;

        const partner = await DeliveryPartner.findById(req.params.id);
        if (!partner) {
            return res.status(404).json({ msg: "Delivery partner not found." });
        }

        if (accountStatus) {
            partner.accountStatus = accountStatus;
            if (accountStatus === "active") {
                partner.isVerified = true;
            }
        }

        if (isVerified !== undefined) {
            partner.isVerified = Boolean(isVerified);
        }

        await partner.save();

        return res.json({
            msg: `Delivery partner account status updated to ${partner.accountStatus}.`,
            partner,
        });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/admin/orders/:id/assign-delivery
 * @desc    Assign order to an approved delivery partner
 * @access  Private (Admin)
 */
exports.assignOrderDeliveryPartner = async (req, res) => {
    try {
        const { partnerId, estimatedDeliveryDate, notes } = req.body;

        if (!partnerId) {
            return res.status(400).json({ msg: "Please select a delivery partner to assign." });
        }

        const partner = await DeliveryPartner.findById(partnerId);
        if (!partner) {
            return res.status(404).json({ msg: "Delivery partner not found." });
        }

        if (partner.accountStatus !== "active") {
            return res.status(400).json({
                msg: `Cannot assign order: Delivery partner account is ${partner.accountStatus}. Only active partners can receive shipments.`,
            });
        }

        if (partner.availabilityStatus === "offline") {
            return res.status(400).json({
                msg: `Cannot assign order: Delivery partner ${partner.fullName} is currently OFFLINE. Only online partners can receive new assignments.`,
            });
        }

        const order = await Order.findById(req.params.id).populate("user", "name email");
        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        if (order.status === "Delivered" || order.deliveryStatus === "delivered") {
            return res.status(400).json({ msg: "Cannot assign: Order has already been delivered." });
        }

        const now = new Date();
        order.deliveryPartner = {
            partnerId: partner._id,
            assignedAt: now,
        };
        order.deliveryStatus = "assigned";
        order.status = "Shipped"; // Sync high-level status for customer tracking
        if (estimatedDeliveryDate) {
            order.estimatedDeliveryDate = new Date(estimatedDeliveryDate);
        }
        if (notes) {
            order.deliveryNotes = notes;
        }

        order.deliveryTimeline.push({
            status: "assigned",
            changedBy: req.user.name,
            changedByRole: "admin",
            timestamp: now,
            note: `Assigned to delivery agent ${partner.fullName} (${partner.vehicleType} - ${partner.vehicleNumber})`,
        });

        await order.save();

        // Notify partner
        partner.notifications.push({
            title: "New Shipment Assigned",
            message: `Order #${order._id.toString().slice(-6)} has been assigned to you. Destination: ${order.shippingAddress?.city || "Local"}`,
            orderId: order._id,
            read: false,
            createdAt: now,
        });
        await partner.save();

        // Send email to delivery partner
        if (partner.email) {
            try {
                await sendEmail(
                    partner.email,
                    `New Shipment Assignment 📦 — Order #${order._id.toString().slice(-6)}`,
                    deliveryAssignedPartnerTemplate(order, partner)
                );
            } catch (emailErr) {
                console.error("Partner assignment email notice error:", emailErr.message);
            }
        }

        // Send email to customer
        if (order.user?.email) {
            try {
                await sendEmail(
                    order.user.email,
                    `Delivery Partner Assigned 🚚 — Order #${order._id.toString().slice(-6)}`,
                    deliveryAssignedCustomerTemplate(order, order.user, partner)
                );
            } catch (emailErr) {
                console.error("Customer delivery assigned email notice error:", emailErr.message);
            }
        }

        return res.json({ msg: `Order successfully assigned to ${partner.fullName}.`, order });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/admin/orders/:id/reassign-delivery
 * @desc    Reassign order to another delivery partner
 * @access  Private (Admin)
 */
exports.reassignOrderDeliveryPartner = async (req, res) => {
    try {
        const { partnerId, reason, estimatedDeliveryDate, notes } = req.body;

        if (!partnerId) {
            return res.status(400).json({ msg: "Please select a replacement delivery partner." });
        }

        const newPartner = await DeliveryPartner.findById(partnerId);
        if (!newPartner) {
            return res.status(404).json({ msg: "Target delivery partner not found." });
        }

        if (newPartner.accountStatus !== "active") {
            return res.status(400).json({ msg: "Target delivery partner is not active." });
        }

        if (newPartner.availabilityStatus === "offline") {
            return res.status(400).json({
                msg: `Cannot reassign order: Delivery partner ${newPartner.fullName} is currently OFFLINE. Only online partners can receive assignments.`,
            });
        }

        const order = await Order.findById(req.params.id).populate("user", "name email");
        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        const now = new Date();
        order.deliveryPartner = {
            partnerId: newPartner._id,
            assignedAt: now,
        };
        order.deliveryStatus = "assigned";
        order.status = "Shipped";
        if (estimatedDeliveryDate) {
            order.estimatedDeliveryDate = new Date(estimatedDeliveryDate);
        }
        if (notes) {
            order.deliveryNotes = notes;
        }

        order.deliveryTimeline.push({
            status: "reassigned",
            changedBy: req.user.name,
            changedByRole: "admin",
            timestamp: now,
            note: `Reassigned to ${newPartner.fullName}. Reason: ${reason || "Operational rebalance"}`,
        });

        await order.save();

        newPartner.notifications.push({
            title: "Reassigned Shipment",
            message: `Order #${order._id.toString().slice(-6)} has been reassigned to you.`,
            orderId: order._id,
            read: false,
            createdAt: now,
        });
        await newPartner.save();

        if (newPartner.email) {
            try {
                await sendEmail(
                    newPartner.email,
                    `New Shipment Assignment 📦 — Order #${order._id.toString().slice(-6)}`,
                    deliveryAssignedPartnerTemplate(order, newPartner)
                );
            } catch (err) {
                console.error("Partner reassignment email error:", err.message);
            }
        }

        return res.json({ msg: `Order reassigned to ${newPartner.fullName}.`, order });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};

/**
 * @route   POST /api/admin/orders/:id/reschedule-delivery
 * @desc    Reschedule delivery date & add notes
 * @access  Private (Admin)
 */
exports.rescheduleOrderDelivery = async (req, res) => {
    try {
        const { estimatedDeliveryDate, notes, partnerId } = req.body;

        const order = await Order.findById(req.params.id).populate("user", "name email");
        if (!order) {
            return res.status(404).json({ msg: "Order not found." });
        }

        const now = new Date();
        if (estimatedDeliveryDate) {
            order.estimatedDeliveryDate = new Date(estimatedDeliveryDate);
        }
        if (notes) {
            order.deliveryNotes = notes;
        }

        if (partnerId) {
            order.deliveryPartner.partnerId = partnerId;
        }

        // Reset status from failed to assigned
        if (order.deliveryStatus === "failed") {
            order.deliveryStatus = "assigned";
        }

        order.deliveryTimeline.push({
            status: "rescheduled",
            changedBy: req.user.name,
            changedByRole: "admin",
            timestamp: now,
            note: `Delivery rescheduled. New arrival: ${order.estimatedDeliveryDate?.toLocaleDateString() || "Next business day"}. Notes: ${notes || "None"}`,
        });

        await order.save();

        return res.json({ msg: "Delivery rescheduled successfully.", order });
    } catch (err) {
        return res.status(500).json({ msg: err.message });
    }
};
