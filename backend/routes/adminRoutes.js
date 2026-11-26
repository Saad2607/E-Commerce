const express = require("express");
const router = express.Router();

const {
    getDashboardStats,
    getDeliveryPartners,
    getDeliveryPartnerById,
    updateDeliveryPartnerStatus,
    assignOrderDeliveryPartner,
    reassignOrderDeliveryPartner,
    rescheduleOrderDelivery,
} = require("../controllers/adminController");

const protect = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");

router.use(protect);
router.use(admin);

router.get("/", getDashboardStats);

// Delivery Partner Management
router.get("/delivery-partners", getDeliveryPartners);
router.get("/delivery-partners/:id", getDeliveryPartnerById);
router.patch("/delivery-partners/:id/status", updateDeliveryPartnerStatus);

// Order Delivery Assignment Actions
router.post("/orders/:id/assign-delivery", assignOrderDeliveryPartner);
router.post("/orders/:id/reassign-delivery", reassignOrderDeliveryPartner);
router.post("/orders/:id/reschedule-delivery", rescheduleOrderDelivery);

module.exports = router;
