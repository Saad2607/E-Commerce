const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test_jwt_secret_32_characters_long_12345";
process.env.OTP_HASH_SECRET = process.env.OTP_HASH_SECRET || "test_otp_hash_secret_54321";
process.env.OTP_TTL_MINUTES = "5";
process.env.OTP_RESEND_COOLDOWN_SECONDS = "2";
process.env.OTP_MAX_ATTEMPTS = "5";
process.env.EMAIL_PROVIDER = "mock";

const User = require("../models/User");
const DeliveryPartner = require("../models/DeliveryPartner");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { getMockMailbox, clearMockMailbox } = require("../utils/emailService");
const deliveryController = require("../controllers/deliveryController");
const adminController = require("../controllers/adminController");
const orderController = require("../controllers/orderController");

const createMockReqRes = (body = {}, params = {}, query = {}, user = null, partner = null) => {
    let statusCode = 200;
    let jsonResponse = null;

    const req = {
        body,
        params,
        query,
        user,
        partner,
        headers: { "user-agent": "Node-Test-Runner" },
        ip: "127.0.0.1",
    };

    const res = {
        status: (code) => {
            statusCode = code;
            return res;
        },
        json: (data) => {
            jsonResponse = data;
            return res;
        },
    };

    return {
        req,
        res,
        getStatus: () => statusCode,
        getJSON: () => jsonResponse,
    };
};

describe("QuickKart Delivery Partner & Logistics Test Suite", () => {
    let customerUser;
    let adminUser;
    let testProduct;

    before(async () => {
        require("dotenv").config();
        await mongoose.connect(process.env.MONGO_URI);

        await User.deleteMany({ email: /@delivery-test\.com$/ });
        await DeliveryPartner.deleteMany({ email: /@delivery-test\.com$/ });
        await Order.deleteMany({ paymentMethod: "Test-Delivery-COD" });
        await Product.deleteMany({ name: "Delivery Test Product" });

        // Create verified customer
        customerUser = await User.create({
            name: "Test Customer",
            email: "customer@delivery-test.com",
            password: "Password123!",
            isVerified: true,
            role: "customer",
        });

        // Create verified admin
        adminUser = await User.create({
            name: "Test Logistics Admin",
            email: "admin@delivery-test.com",
            password: "Password123!",
            isVerified: true,
            isAdmin: true,
            role: "admin",
        });

        // Create test product with stock
        testProduct = await Product.create({
            name: "Delivery Test Product",
            price: 1500,
            stock: 25,
            category: "Electronics",
            description: "Test product for last-mile delivery",
        });
    });

    after(async () => {
        await User.deleteMany({ email: /@delivery-test\.com$/ });
        await DeliveryPartner.deleteMany({ email: /@delivery-test\.com$/ });
        await Order.deleteMany({ paymentMethod: "Test-Delivery-COD" });
        await Product.deleteMany({ name: "Delivery Test Product" });
        await mongoose.disconnect();
    });

    beforeEach(() => {
        clearMockMailbox();
    });

    test("1. Delivery partner registration creates pending account requiring admin approval", async () => {
        const { req, res, getStatus, getJSON } = createMockReqRes({
            fullName: "Rahul Rider",
            email: "rahul@delivery-test.com",
            phone: "9876543210",
            password: "SecretPassword123",
            address: "123 Hub St",
            city: "Mumbai",
            state: "Maharashtra",
            pincode: "400001",
            vehicleType: "Bike",
            vehicleNumber: "MH 01 AB 9999",
        });

        await deliveryController.registerDeliveryPartner(req, res);

        assert.equal(getStatus(), 201);
        const json = getJSON();
        assert.equal(json.requiresVerification, true);

        // Check created partner profile in DB
        const partner = await DeliveryPartner.findOne({ email: "rahul@delivery-test.com" });
        assert.ok(partner);
        assert.equal(partner.accountStatus, "pending");
        assert.equal(partner.vehicleNumber, "MH 01 AB 9999");
    });

    test("2. Unapproved partner cannot login; admin approves partner to active status", async () => {
        // First activate email verification for testing login
        const user = await User.findOne({ email: "rahul@delivery-test.com" });
        user.isVerified = true;
        await user.save();

        // Attempt partner login while pending
        const loginMock1 = createMockReqRes({
            email: "rahul@delivery-test.com",
            password: "SecretPassword123",
        });
        await deliveryController.loginDeliveryPartner(loginMock1.req, loginMock1.res);
        assert.equal(loginMock1.getStatus(), 403);
        assert.equal(loginMock1.getJSON().isPendingApproval, true);

        // Admin approves partner
        const partner = await DeliveryPartner.findOne({ email: "rahul@delivery-test.com" });
        const approveMock = createMockReqRes(
            { accountStatus: "active" },
            { id: partner._id },
            {},
            adminUser
        );
        await adminController.updateDeliveryPartnerStatus(approveMock.req, approveMock.res);
        assert.equal(approveMock.getStatus(), 200);

        // Approved partner logs in successfully
        const loginMock2 = createMockReqRes({
            email: "rahul@delivery-test.com",
            password: "SecretPassword123",
        });
        await deliveryController.loginDeliveryPartner(loginMock2.req, loginMock2.res);
        assert.equal(loginMock2.getStatus(), 200);
        const loginData = loginMock2.getJSON();
        assert.equal(loginData.role, "delivery_partner");
        assert.equal(loginData.partnerProfile.accountStatus, "active");
    });

    test("3. Complete Last-Mile Workflow: Order -> Admin Assign -> Accept -> Pickup -> Out for Delivery -> OTP Verification", async () => {
        const partner = await DeliveryPartner.findOne({ email: "rahul@delivery-test.com" });
        const partnerUser = await User.findById(partner.user);

        // A. Customer creates Cash on Delivery order
        const orderMock = createMockReqRes(
            {
                orderItems: [{ product: testProduct._id, qty: 1 }],
                shippingAddress: {
                    address: "42 Seaside Promenade",
                    city: "Mumbai",
                    postalCode: "400001",
                    country: "India",
                    phone: "9123456780",
                },
                paymentMethod: "Cash on Delivery",
            },
            {},
            {},
            customerUser
        );
        await orderController.createOrder(orderMock.req, orderMock.res);
        assert.equal(orderMock.getStatus(), 201);
        const createdOrder = orderMock.getJSON();

        // B0. Admin CANNOT assign order while delivery partner is OFFLINE
        const offlineAssignMock = createMockReqRes(
            {
                partnerId: partner._id,
                estimatedDeliveryDate: new Date(Date.now() + 86400000),
                notes: "Call customer on arrival",
            },
            { id: createdOrder._id },
            {},
            adminUser
        );
        await adminController.assignOrderDeliveryPartner(offlineAssignMock.req, offlineAssignMock.res);
        assert.equal(offlineAssignMock.getStatus(), 400);
        assert.match(offlineAssignMock.getJSON().msg, /OFFLINE/i);

        // Turn delivery partner ONLINE
        partner.availabilityStatus = "online";
        await partner.save();

        // B. Admin assigns order to online delivery partner
        const assignMock = createMockReqRes(
            {
                partnerId: partner._id,
                estimatedDeliveryDate: new Date(Date.now() + 86400000),
                notes: "Call customer on arrival",
            },
            { id: createdOrder._id },
            {},
            adminUser
        );
        await adminController.assignOrderDeliveryPartner(assignMock.req, assignMock.res);
        assert.equal(assignMock.getStatus(), 200);

        // Check order state in DB
        let order = await Order.findById(createdOrder._id);
        assert.equal(order.deliveryStatus, "assigned");
        assert.equal(order.status, "Shipped");

        // C0. Delivery partner CANNOT accept assignment if OFFLINE
        partner.availabilityStatus = "offline";
        await partner.save();
        const offlineAcceptMock = createMockReqRes({}, { id: order._id }, {}, partnerUser, partner);
        await deliveryController.acceptDelivery(offlineAcceptMock.req, offlineAcceptMock.res);
        assert.equal(offlineAcceptMock.getStatus(), 400);
        assert.match(offlineAcceptMock.getJSON().msg, /offline/i);

        // Turn partner back ONLINE to accept
        partner.availabilityStatus = "online";
        await partner.save();

        // C. Delivery partner accepts assignment while ONLINE
        const acceptMock = createMockReqRes({}, { id: order._id }, {}, partnerUser, partner);
        await deliveryController.acceptDelivery(acceptMock.req, acceptMock.res);
        assert.equal(acceptMock.getStatus(), 200);
        order = await Order.findById(order._id);
        assert.equal(order.deliveryStatus, "accepted");

        // D. Delivery partner confirms package pickup
        const pickupMock = createMockReqRes({}, { id: order._id }, {}, partnerUser, partner);
        await deliveryController.confirmPickup(pickupMock.req, pickupMock.res);
        assert.equal(pickupMock.getStatus(), 200);
        order = await Order.findById(order._id);
        assert.equal(order.deliveryStatus, "picked_up");

        // E. Delivery partner departs -> starts delivery (Out for Delivery + OTP generated)
        clearMockMailbox();
        const startMock = createMockReqRes({}, { id: order._id }, {}, partnerUser, partner);
        await deliveryController.startDelivery(startMock.req, startMock.res);
        assert.equal(startMock.getStatus(), 200);

        order = await Order.findById(order._id);
        assert.equal(order.deliveryStatus, "out_for_delivery");
        assert.equal(order.status, "Out for Delivery");
        assert.ok(order.deliveryOtpHash);

        // Verify email with OTP was sent to customer
        const mailbox = getMockMailbox();
        assert.ok(mailbox.length > 0);
        const otpEmail = mailbox.find(
            (m) => m.to === customerUser.email && m.subject.includes("Delivery OTP")
        );
        assert.ok(otpEmail, "Customer must receive out for delivery email containing OTP");
        assert.match(otpEmail.subject, /Delivery OTP/i);

        // Extract 6-digit OTP from email HTML
        const otpMatch = otpEmail.html.match(/font-family:\s*monospace;\">\s*(\d{6})\s*<\/div>/) || otpEmail.html.match(/\b\d{6}\b/);
        assert.ok(otpMatch, "Delivery OTP must be present in email template");
        const realOtp = otpMatch[1] || otpMatch[0];

        // F. Incorrect OTP test
        const wrongOtpMock = createMockReqRes({ otp: "000000" }, { id: order._id }, {}, partnerUser, partner);
        await deliveryController.verifyDeliveryOtp(wrongOtpMock.req, wrongOtpMock.res);
        assert.equal(wrongOtpMock.getStatus(), 400);

        // G. Correct OTP test
        const correctOtpMock = createMockReqRes({ otp: realOtp }, { id: order._id }, {}, partnerUser, partner);
        await deliveryController.verifyDeliveryOtp(correctOtpMock.req, correctOtpMock.res);
        assert.equal(correctOtpMock.getStatus(), 200);

        // H. Verify order is now Delivered and COD settled
        order = await Order.findById(order._id);
        assert.equal(order.deliveryStatus, "delivered");
        assert.equal(order.status, "Delivered");
        assert.equal(order.isDelivered, true);
        assert.equal(order.isPaid, true); // COD settled!
        assert.equal(order.deliveryOtpHash, null); // OTP cleared!

        // I. Verify OTP replay protection
        const replayMock = createMockReqRes({ otp: realOtp }, { id: order._id }, {}, partnerUser, partner);
        await deliveryController.verifyDeliveryOtp(replayMock.req, replayMock.res);
        assert.equal(replayMock.getStatus(), 400);

        // J. Verify partner stats updated
        const updatedPartner = await DeliveryPartner.findById(partner._id);
        assert.ok(updatedPartner.completedDeliveries >= 1);
        assert.equal(updatedPartner.availabilityStatus, "online");
    });

    test("4. Security: Access controls and role separation", async () => {
        const partner = await DeliveryPartner.findOne({ email: "rahul@delivery-test.com" });
        const partnerUser = await User.findById(partner.user);

        // Customer cannot access delivery stats
        const customerAccessMock = createMockReqRes({}, {}, {}, customerUser, null);
        const deliveryMiddleware = require("../middleware/deliveryPartnerMiddleware");
        let blocked = false;
        await deliveryMiddleware(customerAccessMock.req, customerAccessMock.res, () => {
            blocked = false;
        });
        assert.equal(customerAccessMock.getStatus(), 403);

        // Delivery partner cannot access admin endpoints
        const adminMiddleware = require("../middleware/adminMiddleware");
        const partnerAdminMock = createMockReqRes({}, {}, {}, partnerUser, partner);
        await adminMiddleware(partnerAdminMock.req, partnerAdminMock.res, () => {});
        assert.equal(partnerAdminMock.getStatus(), 403);
    });
});
