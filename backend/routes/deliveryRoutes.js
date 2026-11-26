const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const deliveryPartner = require("../middleware/deliveryPartnerMiddleware");

const {
    registerDeliveryPartner,
    loginDeliveryPartner,
    getDeliveryProfile,
    updateDeliveryProfile,
    updateAvailabilityStatus,
    getAssignedOrders,
    getOrderDetail,
    acceptDelivery,
    rejectDelivery,
    confirmPickup,
    startDelivery,
    verifyDeliveryOtp,
    markDeliveryFailed,
    getDeliveryStats,
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
} = require("../controllers/deliveryController");

// Public registration & login
router.post("/register", registerDeliveryPartner);
router.post("/login", loginDeliveryPartner);

// Partner Authenticated Endpoints
router.use(protect);
router.use(deliveryPartner);

router.get("/profile", getDeliveryProfile);
router.put("/profile", updateDeliveryProfile);
router.patch("/status", updateAvailabilityStatus);
router.put("/status", updateAvailabilityStatus);
router.patch("/availability", updateAvailabilityStatus);
router.put("/availability", updateAvailabilityStatus);
router.get("/stats", getDeliveryStats);

// Orders & Lifecycle
router.get("/orders", getAssignedOrders);
router.get("/orders/:id", getOrderDetail);
router.post("/orders/:id/accept", acceptDelivery);
router.post("/orders/:id/reject", rejectDelivery);
router.post("/orders/:id/pickup", confirmPickup);
router.post("/orders/:id/start", startDelivery);
router.post("/orders/:id/verify-delivery", verifyDeliveryOtp);
router.post("/orders/:id/fail", markDeliveryFailed);

// Notifications
router.get("/notifications", getNotifications);
router.put("/notifications/read-all", markAllNotificationsRead);
router.put("/notifications/:id/read", markNotificationRead);

module.exports = router;
