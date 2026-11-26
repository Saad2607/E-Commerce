const Order = require("../models/Order");
const sendEmail = require("../config/email");
const User = require("../models/User");
const Product = require("../models/Product");
const generateInvoice = require("../utils/generateInvoice");
const { orderStatusTemplate, orderTemplate } = require("../utils/emailTemplates");

const VALID_STATUSES = ["Pending", "Shipped", "Out for Delivery", "Delivered"];

// Create Order (handles online payment setup or immediate Cash on Delivery)
exports.createOrder = async (req, res) => {
    try {
        const { orderItems, shippingAddress, paymentMethod } = req.body;

        if (!Array.isArray(orderItems) || orderItems.length === 0) {
            return res.status(400).json({ msg: "No items in order" });
        }

        const validatedItems = [];
        let totalPrice = 0;

        for (const item of orderItems) {
            const product = await Product.findById(item.product);
            if (!product) {
                return res.status(404).json({ msg: `Product not found` });
            }

            const qty = Math.max(1, Number(item.qty) || 1);
            const stock = product.stock ?? product.countInStock ?? 0;

            if (stock < qty) {
                return res.status(400).json({ msg: `Insufficient stock for ${product.name}` });
            }

            totalPrice += product.price * qty;
            validatedItems.push({
                product: product._id,
                name: product.name,
                qty,
                price: product.price,
                image: product.images?.[0] || "",
            });
        }

        const isCashOnDelivery =
            paymentMethod === "Cash on Delivery" ||
            paymentMethod === "COD";

        const order = new Order({
            user: req.user._id,
            orderItems: validatedItems,
            shippingAddress,
            paymentMethod: paymentMethod || "Razorpay",
            totalPrice,
            isPaid: false,
            status: "Pending",
            deliveryStatus: "unassigned",
            deliveryTimeline: [
                {
                    status: "created",
                    changedBy: "Customer",
                    changedByRole: "customer",
                    timestamp: new Date(),
                    note: "Order placed successfully.",
                },
            ],
        });

        const createdOrder = await order.save();

        // For Cash on Delivery, confirm order immediately, deduct stock, clear cart, and send confirmation email
        if (isCashOnDelivery) {
            for (const item of createdOrder.orderItems) {
                await Product.findByIdAndUpdate(item.product, {
                    $inc: { stock: -item.qty },
                });
            }

            const user = await User.findById(req.user._id);
            if (user) {
                user.cart = [];
                await user.save();
            }

            let emailSent = false;
            try {
                const attachments = [];
                try {
                    const pdfBuffer = await generateInvoice(createdOrder, user);
                    attachments.push({
                        filename: `QuickKart-Invoice-${createdOrder._id}.pdf`,
                        content: pdfBuffer,
                    });
                } catch (pdfErr) {
                    console.error("Invoice PDF generation failed:", pdfErr.message);
                }

                await sendEmail(
                    user.email,
                    "Order Confirmed (Cash on Delivery) — QuickKart 📦",
                    orderTemplate(createdOrder, user, "CASH_ON_DELIVERY"),
                    attachments
                );
                emailSent = true;
            } catch (emailErr) {
                console.error("COD order confirmation email failed:", emailErr.message);
            }

            return res.status(201).json({
                ...createdOrder.toObject(),
                isCod: true,
                emailSent,
            });
        }

        res.status(201).json(createdOrder);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ✅ Get My Orders
exports.getMyOrders = async (req, res) => {
    try {
        const orders = await Order.find({ user: req.user._id })
            .populate("orderItems.product")
            .populate("deliveryPartner.partnerId", "fullName vehicleType rating")
            .sort({ createdAt: -1 });

        res.json(orders);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getOrderInvoice = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ msg: "Order not found" });
        }
        if (order.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({ msg: "Not authorized" });
        }

        const isCod = order.paymentMethod === "Cash on Delivery" || order.paymentMethod === "COD";
        if (!order.isPaid && !isCod) {
            return res.status(400).json({ msg: "Invoice available only for confirmed orders" });
        }

        const user = await User.findById(req.user._id);
        const pdfBuffer = await generateInvoice(order, user);

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="QuickKart-Invoice-${order._id}.pdf"`
        );
        res.send(pdfBuffer);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// ✅ Admin: Get All Orders (sorted newest first)
exports.getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find()
            .populate("user", "name email")
            .populate("orderItems.product")
            .populate("deliveryPartner.partnerId", "fullName phone vehicleType vehicleNumber availabilityStatus accountStatus")
            .sort({ createdAt: -1 });

        res.json(orders);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Update Order status (Admin)
exports.updateOrderStatus = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ msg: "Order not found" });
        }

        if (!VALID_STATUSES.includes(req.body.status)) {
            return res.status(400).json({ msg: "Invalid order status" });
        }

        order.status = req.body.status;

        if (req.body.status === "Delivered") {
            order.isDelivered = true;
            order.deliveredAt = Date.now();
            order.driverPayout = 50;
            // If COD, mark paid upon successful delivery
            if (order.paymentMethod === "Cash on Delivery" || order.paymentMethod === "COD") {
                order.isPaid = true;
                order.paidAt = Date.now();
            }

            if (order.deliveryPartner?.partnerId && order.deliveryStatus !== "delivered") {
                order.deliveryStatus = "delivered";
                order.deliveryPartner.deliveredAt = Date.now();
                const DeliveryPartner = require("../models/DeliveryPartner");
                await DeliveryPartner.findByIdAndUpdate(order.deliveryPartner.partnerId, {
                    $inc: { completedDeliveries: 1, totalDeliveries: 1, totalEarnings: 50 },
                    availabilityStatus: "online",
                });
            }
        }

        await order.save();

        const user = await User.findById(order.user);
        if (user) {
            try {
                await sendEmail(
                    user.email,
                    "Order Update 🚚 — QuickKart",
                    orderStatusTemplate(order, user)
                );
            } catch (emailErr) {
                console.error("Order status email failed:", emailErr.message);
            }
        }

        res.json(order);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getAdminStats = async (req, res) => {
    try {
        const totalOrders = await Order.countDocuments();
        const totalUsers = await User.countDocuments();
        const totalProducts = await Product.countDocuments();

        const revenueData = await Order.aggregate([
            { $match: { isPaid: true } },
            {
                $group: {
                    _id: null,
                    totalRevenue: { $sum: "$totalPrice" },
                },
            },
        ]);

        res.json({
            totalOrders,
            totalUsers,
            totalProducts,
            totalRevenue: revenueData[0]?.totalRevenue || 0,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
