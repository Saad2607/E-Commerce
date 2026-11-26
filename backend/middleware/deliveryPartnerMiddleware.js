const DeliveryPartner = require("../models/DeliveryPartner");

const deliveryPartner = async (req, res, next) => {
    try {
        if (!req.user || req.user.role !== "delivery_partner") {
            return res.status(403).json({ msg: "Access denied. Delivery partner credentials required." });
        }

        const partner = await DeliveryPartner.findOne({ user: req.user._id });

        if (!partner) {
            return res.status(404).json({ msg: "Delivery partner profile not found." });
        }

        req.partner = partner;
        next();
    } catch (err) {
        return res.status(500).json({ msg: "Delivery partner authorization error" });
    }
};

module.exports = deliveryPartner;
