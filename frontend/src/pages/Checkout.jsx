import { useEffect, useState, useRef } from "react";
import API from "../services/api";
import { showSuccess, showError } from "../utils/toast";
import { useNavigate } from "react-router-dom";
import { getStoredUser } from "../utils/getStoredUser";
import PageLayout from "../components/PageLayout";
import {
    FaMapMarkerAlt,
    FaCreditCard,
    FaMoneyBillWave,
    FaUniversity,
    FaWallet,
    FaMobileAlt,
    FaShieldAlt,
    FaQrcode,
    FaCheckCircle,
    FaLock,
    FaInfoCircle,
    FaCcVisa,
    FaCcMastercard,
    FaCcAmex,
} from "react-icons/fa";
import { SiGooglepay, SiPhonepe, SiPaytm } from "react-icons/si";

const POPULAR_BANKS = [
    { id: "HDFC", name: "HDFC Bank", short: "HDFC" },
    { id: "SBIN", name: "State Bank of India", short: "SBI" },
    { id: "ICIC", name: "ICICI Bank", short: "ICICI" },
    { id: "UTIB", name: "Axis Bank", short: "Axis" },
    { id: "KKBK", name: "Kotak Mahindra", short: "Kotak" },
    { id: "PUNB", name: "Punjab National Bank", short: "PNB" },
];

const OTHER_BANKS = [
    "Bank of Baroda",
    "Canara Bank",
    "IndusInd Bank",
    "Union Bank of India",
    "IDFC FIRST Bank",
    "YES Bank",
    "Federal Bank",
    "Bank of India",
    "Central Bank of India",
    "Indian Bank",
    "RBL Bank",
];

const WALLETS = [
    { id: "paytm", name: "Paytm Wallet", desc: "Fast 1-click checkout" },
    { id: "phonepe", name: "PhonePe Wallet", desc: "Direct balance deduction" },
    { id: "amazonpay", name: "Amazon Pay", desc: "Pay with Amazon balance" },
    { id: "mobikwik", name: "MobiKwik", desc: "Instant wallet payment" },
    { id: "simpl", name: "Simpl (Pay Later)", desc: "Pay after 15 days, 0% interest" },
];

const Checkout = () => {
    const navigate = useNavigate();
    const [cart, setCart] = useState([]);
    const [address, setAddress] = useState("");
    const [loading, setLoading] = useState(false);
    const submittingRef = useRef(false);

    // Payment Selection State
    // "upi" | "card" | "cod" | "netbanking" | "wallet" | "razorpay"
    const [paymentMethod, setPaymentMethod] = useState("upi");

    // Sub-options
    const [upiType, setUpiType] = useState("gpay"); // "gpay" | "phonepe" | "paytm" | "upi_id" | "qr"
    const [upiId, setUpiId] = useState("");

    const [cardData, setCardData] = useState({
        number: "",
        name: "",
        expiry: "",
        cvv: "",
        save: true,
    });

    const [selectedBank, setSelectedBank] = useState("HDFC");
    const [selectedWallet, setSelectedWallet] = useState("paytm");

    useEffect(() => {
        const fetchCart = async () => {
            try {
                const { data } = await API.get("/cart");
                setCart(data);
            } catch (err) {
                showError(err.response?.data?.msg || "Failed to load cart");
            }
        };
        fetchCart();
    }, []);

    const totalPrice = cart.reduce(
        (acc, item) => acc + (item.product?.price ?? 0) * item.qty,
        0
    );

    // Format Card Number (adds spaces every 4 digits)
    const handleCardNumberChange = (e) => {
        const val = e.target.value.replace(/\D/g, "").slice(0, 16);
        const formatted = val.replace(/(\d{4})(?=\d)/g, "$1 ");
        setCardData((prev) => ({ ...prev, number: formatted }));
    };

    // Format Expiry (MM/YY)
    const handleExpiryChange = (e) => {
        let val = e.target.value.replace(/\D/g, "").slice(0, 4);
        if (val.length >= 3) {
            val = `${val.slice(0, 2)}/${val.slice(2)}`;
        }
        setCardData((prev) => ({ ...prev, expiry: val }));
    };

    // Detect card brand icon
    const getCardBrandIcon = () => {
        const raw = cardData.number.replace(/\s/g, "");
        if (raw.startsWith("4")) return <FaCcVisa className="text-blue-500 text-xl" />;
        if (raw.startsWith("51") || raw.startsWith("52") || raw.startsWith("53") || raw.startsWith("54") || raw.startsWith("55"))
            return <FaCcMastercard className="text-orange-500 text-xl" />;
        if (raw.startsWith("34") || raw.startsWith("37"))
            return <FaCcAmex className="text-blue-400 text-xl" />;
        return <FaCreditCard className="text-gray-400 text-lg" />;
    };

    // Get descriptive payment label
    const getDescriptivePaymentMethod = () => {
        switch (paymentMethod) {
            case "cod":
                return "Cash on Delivery";
            case "upi":
                if (upiType === "gpay") return "UPI (Google Pay)";
                if (upiType === "phonepe") return "UPI (PhonePe)";
                if (upiType === "paytm") return "UPI (Paytm)";
                if (upiType === "qr") return "UPI (QR Code)";
                return upiId ? `UPI (${upiId})` : "UPI";
            case "card":
                return "Credit / Debit Card";
            case "netbanking":
                return `Net Banking (${selectedBank})`;
            case "wallet": {
                const w = WALLETS.find((item) => item.id === selectedWallet);
                return w ? `Wallet (${w.name})` : "Digital Wallet";
            }
            case "razorpay":
            default:
                return "Razorpay Gateway";
        }
    };

    const handlePlaceOrder = async () => {
        if (submittingRef.current) return;
        if (!address.trim()) return showError("Please enter your delivery shipping address ❌");
        if (cart.length === 0) return showError("Your shopping cart is empty ❌");

        // Input validation for custom options
        if (paymentMethod === "upi" && upiType === "upi_id") {
            if (!upiId.trim() || !upiId.includes("@")) {
                return showError("Please enter a valid UPI ID (e.g. yourname@okhdfcbank) ❌");
            }
        }

        if (paymentMethod === "card") {
            const rawCard = cardData.number.replace(/\s/g, "");
            if (rawCard.length < 15) {
                return showError("Please enter a valid 16-digit card number ❌");
            }
            if (!cardData.expiry || cardData.expiry.length < 5) {
                return showError("Please enter a valid card expiry (MM/YY) ❌");
            }
            if (!cardData.cvv || cardData.cvv.length < 3) {
                return showError("Please enter the 3 or 4-digit CVV ❌");
            }
        }

        submittingRef.current = true;
        setLoading(true);

        const descriptiveMethod = getDescriptivePaymentMethod();

        try {
            const orderItems = cart.map((item) => ({
                product: item.product._id,
                name: item.product.name,
                qty: item.qty,
                price: item.product.price,
                image: item.product.images?.[0],
            }));

            // 1. CASH ON DELIVERY (No gateway required)
            if (paymentMethod === "cod") {
                const { data: order } = await API.post("/orders", {
                    orderItems,
                    shippingAddress: { address, city: "", postalCode: "", country: "India" },
                    paymentMethod: "Cash on Delivery",
                });

                showSuccess("Order Placed Successfully via Cash on Delivery! 📦");
                setLoading(false);
                submittingRef.current = false;
                navigate("/order-success", {
                    state: {
                        paid: false,
                        isCod: true,
                        orderId: order._id,
                        paymentMethod: "Cash on Delivery",
                    },
                });
                return;
            }

            // 2. ONLINE PAYMENT CHANNELS (UPI, Card, Net Banking, Wallet, Razorpay)
            if (!import.meta.env.VITE_RAZORPAY_KEY_ID) {
                submittingRef.current = false;
                setLoading(false);
                return showError("Razorpay Key ID missing in frontend .env ❌");
            }
            if (!window.Razorpay) {
                submittingRef.current = false;
                setLoading(false);
                return showError("Razorpay script failed to load. Please refresh the page ❌");
            }

            const { data: order } = await API.post("/orders", {
                orderItems,
                shippingAddress: { address, city: "", postalCode: "", country: "India" },
                paymentMethod: descriptiveMethod,
            });

            const { data: paymentData } = await API.post("/payment/create-order", {
                orderId: order._id,
            });

            const user = getStoredUser();

            // Map method to Razorpay prefill channel
            let rzpMethodPrefill = "card";
            if (paymentMethod === "upi") rzpMethodPrefill = "upi";
            if (paymentMethod === "netbanking") rzpMethodPrefill = "netbanking";
            if (paymentMethod === "wallet") rzpMethodPrefill = "wallet";

            const options = {
                key: import.meta.env.VITE_RAZORPAY_KEY_ID,
                amount: paymentData.amount,
                currency: paymentData.currency,
                name: "QuickKart",
                description: `Payment for Order #${order._id.slice(-6)}`,
                order_id: paymentData.razorpayOrderId,
                handler: async (response) => {
                    try {
                        const { data } = await API.post("/payment/verify", {
                            orderId: order._id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            paymentMethod: descriptiveMethod,
                        });

                        showSuccess("Payment Successful ✅");
                        if (data.emailSent === false) {
                            showError(
                                "Payment completed, but invoice email could not be sent. Please check My Orders."
                            );
                        }
                        navigate("/order-success", {
                            state: {
                                paid: true,
                                isCod: false,
                                orderId: order._id,
                                paymentMethod: descriptiveMethod,
                            },
                        });
                    } catch (err) {
                        showError(
                            err.response?.data?.msg ||
                                "Payment verification failed. Check My Orders or contact support."
                        );
                    } finally {
                        setLoading(false);
                        submittingRef.current = false;
                    }
                },
                prefill: {
                    name: cardData.name || user?.name || "",
                    email: user?.email || "",
                    method: rzpMethodPrefill,
                    ...(paymentMethod === "upi" && upiId ? { vpa: upiId } : {}),
                },
                theme: { color: "#EAB308" },
            };

            const rzp = new window.Razorpay(options);
            rzp.on("payment.failed", () => {
                showError("Payment was cancelled or failed ❌");
                setLoading(false);
                submittingRef.current = false;
            });
            rzp.on("modal.closed", () => {
                setLoading(false);
                submittingRef.current = false;
            });
            rzp.open();
        } catch (err) {
            showError(
                err.response?.data?.msg ||
                    err.response?.data?.message ||
                    err.message ||
                    "Order Failed ❌"
            );
            setLoading(false);
            submittingRef.current = false;
        }
    };

    return (
        <PageLayout
            title="Secure Checkout"
            subtitle="Choose your preferred payment method from Cards, UPI, Net Banking, Wallets, or Cash on Delivery"
        >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                {/* Left 2 Columns: Address, Payment Methods, Order Items */}
                <div className="lg:col-span-2 space-y-6">
                    {/* 1. Delivery Address Card */}
                    <div className="qk-card p-6 sm:p-7 border-gray-200 dark:border-gray-800/90 shadow-xl">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                                    <FaMapMarkerAlt size={14} />
                                </div>
                                <h2 className="font-extrabold text-gray-900 dark:text-white text-base tracking-tight">
                                    1. Shipping Address
                                </h2>
                            </div>
                            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold uppercase tracking-wider">
                                Doorstep Delivery
                            </span>
                        </div>
                        <textarea
                            placeholder="Enter your street address, apartment / suite, landmark, city, state and PIN code..."
                            className="qk-input min-h-[100px] resize-none leading-relaxed text-sm"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                        />
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-2 flex items-center gap-1.5">
                            <FaInfoCircle size={11} className="text-amber-500" />
                            Please ensure your address is accurate for timely dispatch and SMS notifications.
                        </p>
                    </div>

                    {/* 2. Payment Method Selector */}
                    <div className="qk-card p-6 sm:p-7 border-gray-200 dark:border-gray-800/90 shadow-xl">
                        <div className="flex items-center justify-between mb-5 pb-3 border-b border-gray-200 dark:border-gray-800">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                                    <FaLock size={13} />
                                </div>
                                <h2 className="font-extrabold text-gray-900 dark:text-white text-base tracking-tight">
                                    2. Select Payment Method
                                </h2>
                            </div>
                            <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                <FaShieldAlt size={9} /> 100% Secure
                            </span>
                        </div>

                        {/* Payment Method Accordion Options */}
                        <div className="space-y-3.5">
                            {/* OPTION A: UPI (Google Pay, PhonePe, Paytm, QR) */}
                            <div
                                onClick={() => setPaymentMethod("upi")}
                                className={`rounded-2xl border transition-all cursor-pointer overflow-hidden ${
                                    paymentMethod === "upi"
                                        ? "border-amber-500 bg-amber-500/5 dark:bg-amber-500/10 shadow-md ring-1 ring-amber-500/30"
                                        : "border-gray-200 dark:border-gray-800/90 bg-white dark:bg-[#0b0f17]/50 hover:border-gray-300 dark:hover:border-gray-700"
                                }`}
                            >
                                <div className="p-4 sm:p-4.5 flex items-center justify-between">
                                    <div className="flex items-center gap-3.5">
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            checked={paymentMethod === "upi"}
                                            onChange={() => setPaymentMethod("upi")}
                                            className="w-4 h-4 text-amber-500 focus:ring-amber-400 cursor-pointer accent-amber-500"
                                        />
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <p className="font-bold text-gray-900 dark:text-white text-sm">
                                                    UPI (Google Pay, PhonePe, Paytm, QR)
                                                </p>
                                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                                                    Fastest
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                Instant zero-fee transfer via any UPI app or QR scan
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 text-xl text-gray-600 dark:text-gray-400">
                                        <SiGooglepay className="text-[#4285F4]" title="Google Pay" />
                                        <SiPhonepe className="text-[#5f259f]" title="PhonePe" />
                                        <SiPaytm className="text-[#002e6e]" title="Paytm" />
                                    </div>
                                </div>

                                {paymentMethod === "upi" && (
                                    <div
                                        className="px-4 pb-4 pt-1 sm:px-6 sm:pb-5 border-t border-amber-500/20 space-y-3 animate-fade-in"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                                            {[
                                                { id: "gpay", label: "Google Pay", icon: SiGooglepay, color: "text-[#4285F4]" },
                                                { id: "phonepe", label: "PhonePe", icon: SiPhonepe, color: "text-[#5f259f]" },
                                                { id: "paytm", label: "Paytm", icon: SiPaytm, color: "text-[#002e6e]" },
                                                { id: "upi_id", label: "Enter UPI ID", icon: FaMobileAlt, color: "text-amber-500" },
                                            ].map(({ id, label, icon: Icon, color }) => (
                                                <button
                                                    key={id}
                                                    type="button"
                                                    onClick={() => setUpiType(id)}
                                                    className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition-all ${
                                                        upiType === id
                                                            ? "border-amber-500 bg-amber-500/10 text-gray-900 dark:text-white shadow-sm"
                                                            : "border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#111827] text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-700"
                                                    }`}
                                                >
                                                    <Icon className={`text-lg ${color}`} />
                                                    <span>{label}</span>
                                                </button>
                                            ))}
                                        </div>

                                        {upiType === "upi_id" && (
                                            <div className="pt-2">
                                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                                                    Enter your UPI ID / VPA
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        placeholder="e.g. yourname@okhdfcbank or 9876543210@paytm"
                                                        value={upiId}
                                                        onChange={(e) => setUpiId(e.target.value.toLowerCase())}
                                                        className="qk-input pr-10 text-xs"
                                                    />
                                                    {upiId.includes("@") && (
                                                        <FaCheckCircle className="absolute right-3.5 top-1/2 -translate-y-1/2 text-emerald-500 text-sm" />
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-gray-500 mt-1">
                                                    A payment request will be sent to your UPI app for approval.
                                                </p>
                                            </div>
                                        )}

                                        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                                            <FaQrcode size={14} className="shrink-0" />
                                            <span>
                                                Scan & Pay QR code option will also be available on the payment screen.
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* OPTION B: Credit & Debit Cards */}
                            <div
                                onClick={() => setPaymentMethod("card")}
                                className={`rounded-2xl border transition-all cursor-pointer overflow-hidden ${
                                    paymentMethod === "card"
                                        ? "border-amber-500 bg-amber-500/5 dark:bg-amber-500/10 shadow-md ring-1 ring-amber-500/30"
                                        : "border-gray-200 dark:border-gray-800/90 bg-white dark:bg-[#0b0f17]/50 hover:border-gray-300 dark:hover:border-gray-700"
                                }`}
                            >
                                <div className="p-4 sm:p-4.5 flex items-center justify-between">
                                    <div className="flex items-center gap-3.5">
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            checked={paymentMethod === "card"}
                                            onChange={() => setPaymentMethod("card")}
                                            className="w-4 h-4 text-amber-500 focus:ring-amber-400 cursor-pointer accent-amber-500"
                                        />
                                        <div>
                                            <p className="font-bold text-gray-900 dark:text-white text-sm">
                                                Credit / Debit Cards
                                            </p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                Visa, MasterCard, RuPay, Maestro & American Express
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 text-xl">
                                        <FaCcVisa className="text-blue-500" title="Visa" />
                                        <FaCcMastercard className="text-orange-500" title="Mastercard" />
                                        <FaCcAmex className="text-blue-400" title="Amex" />
                                    </div>
                                </div>

                                {paymentMethod === "card" && (
                                    <div
                                        className="px-4 pb-4 pt-2 sm:px-6 sm:pb-5 border-t border-amber-500/20 space-y-3.5 animate-fade-in"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div>
                                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                                Card Number
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    placeholder="0000 0000 0000 0000"
                                                    value={cardData.number}
                                                    onChange={handleCardNumberChange}
                                                    maxLength={19}
                                                    className="qk-input pr-10 font-mono text-xs"
                                                />
                                                <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                                                    {getCardBrandIcon()}
                                                </div>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                                Cardholder Name
                                            </label>
                                            <input
                                                type="text"
                                                placeholder="Name as printed on card"
                                                value={cardData.name}
                                                onChange={(e) => setCardData({ ...cardData, name: e.target.value })}
                                                className="qk-input text-xs"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                                    Expiry Date
                                                </label>
                                                <input
                                                    type="text"
                                                    placeholder="MM / YY"
                                                    value={cardData.expiry}
                                                    onChange={handleExpiryChange}
                                                    maxLength={5}
                                                    className="qk-input font-mono text-xs"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                                    CVV / CVC
                                                </label>
                                                <input
                                                    type="password"
                                                    placeholder="•••"
                                                    value={cardData.cvv}
                                                    onChange={(e) =>
                                                        setCardData({
                                                            ...cardData,
                                                            cvv: e.target.value.replace(/\D/g, "").slice(0, 4),
                                                        })
                                                    }
                                                    maxLength={4}
                                                    className="qk-input font-mono text-xs"
                                                />
                                            </div>
                                        </div>

                                        <div className="pt-1 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                                            <label className="flex items-center gap-2 cursor-pointer select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={cardData.save}
                                                    onChange={(e) => setCardData({ ...cardData, save: e.target.checked })}
                                                    className="rounded border-gray-300 text-amber-500 focus:ring-amber-400 accent-amber-500"
                                                />
                                                <span>Save card securely as per RBI guidelines</span>
                                            </label>
                                            <span className="flex items-center gap-1 font-mono text-emerald-600 dark:text-emerald-400">
                                                <FaLock size={10} /> 256-Bit Encrypted
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* OPTION C: Cash on Delivery (COD) */}
                            <div
                                onClick={() => setPaymentMethod("cod")}
                                className={`rounded-2xl border transition-all cursor-pointer overflow-hidden ${
                                    paymentMethod === "cod"
                                        ? "border-amber-500 bg-amber-500/5 dark:bg-amber-500/10 shadow-md ring-1 ring-amber-500/30"
                                        : "border-gray-200 dark:border-gray-800/90 bg-white dark:bg-[#0b0f17]/50 hover:border-gray-300 dark:hover:border-gray-700"
                                }`}
                            >
                                <div className="p-4 sm:p-4.5 flex items-center justify-between">
                                    <div className="flex items-center gap-3.5">
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            checked={paymentMethod === "cod"}
                                            onChange={() => setPaymentMethod("cod")}
                                            className="w-4 h-4 text-amber-500 focus:ring-amber-400 cursor-pointer accent-amber-500"
                                        />
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <p className="font-bold text-gray-900 dark:text-white text-sm">
                                                    Cash on Delivery (Pay on Arrival)
                                                </p>
                                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                                                    Zero Advance
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                Pay cash or via UPI at your doorstep upon parcel arrival
                                            </p>
                                        </div>
                                    </div>
                                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400">
                                        <FaMoneyBillWave size={17} />
                                    </div>
                                </div>

                                {paymentMethod === "cod" && (
                                    <div
                                        className="px-4 pb-4 pt-1 sm:px-6 sm:pb-5 border-t border-amber-500/20 space-y-2.5 animate-fade-in"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                                            ✓ <strong>Instant Order Confirmation:</strong> Your order will be placed right away. You can pay using cash or any UPI app to the delivery executive when the parcel reaches your address.
                                        </div>
                                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                            Tip: Please keep exact cash (₹{totalPrice.toLocaleString("en-IN")}) or phone ready to scan the delivery QR code.
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* OPTION D: Net Banking */}
                            <div
                                onClick={() => setPaymentMethod("netbanking")}
                                className={`rounded-2xl border transition-all cursor-pointer overflow-hidden ${
                                    paymentMethod === "netbanking"
                                        ? "border-amber-500 bg-amber-500/5 dark:bg-amber-500/10 shadow-md ring-1 ring-amber-500/30"
                                        : "border-gray-200 dark:border-gray-800/90 bg-white dark:bg-[#0b0f17]/50 hover:border-gray-300 dark:hover:border-gray-700"
                                }`}
                            >
                                <div className="p-4 sm:p-4.5 flex items-center justify-between">
                                    <div className="flex items-center gap-3.5">
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            checked={paymentMethod === "netbanking"}
                                            onChange={() => setPaymentMethod("netbanking")}
                                            className="w-4 h-4 text-amber-500 focus:ring-amber-400 cursor-pointer accent-amber-500"
                                        />
                                        <div>
                                            <p className="font-bold text-gray-900 dark:text-white text-sm">
                                                Net Banking
                                            </p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                Direct account transfer across 50+ supported Indian banks
                                            </p>
                                        </div>
                                    </div>
                                    <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300">
                                        <FaUniversity size={16} />
                                    </div>
                                </div>

                                {paymentMethod === "netbanking" && (
                                    <div
                                        className="px-4 pb-4 pt-2 sm:px-6 sm:pb-5 border-t border-amber-500/20 space-y-3 animate-fade-in"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                                            Popular Banks
                                        </p>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                            {POPULAR_BANKS.map((b) => (
                                                <button
                                                    key={b.id}
                                                    type="button"
                                                    onClick={() => setSelectedBank(b.short)}
                                                    className={`p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                                                        selectedBank === b.short
                                                            ? "border-amber-500 bg-amber-500/10 text-gray-900 dark:text-white shadow-sm ring-1 ring-amber-500/40"
                                                            : "border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#111827] text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-700"
                                                    }`}
                                                >
                                                    {b.name}
                                                </button>
                                            ))}
                                        </div>

                                        <div className="pt-2">
                                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                                Or Select from other banks:
                                            </label>
                                            <select
                                                value={selectedBank}
                                                onChange={(e) => setSelectedBank(e.target.value)}
                                                className="qk-input text-xs py-2"
                                            >
                                                {OTHER_BANKS.map((bank) => (
                                                    <option key={bank} value={bank}>
                                                        {bank}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* OPTION E: Digital Wallets & Pay Later */}
                            <div
                                onClick={() => setPaymentMethod("wallet")}
                                className={`rounded-2xl border transition-all cursor-pointer overflow-hidden ${
                                    paymentMethod === "wallet"
                                        ? "border-amber-500 bg-amber-500/5 dark:bg-amber-500/10 shadow-md ring-1 ring-amber-500/30"
                                        : "border-gray-200 dark:border-gray-800/90 bg-white dark:bg-[#0b0f17]/50 hover:border-gray-300 dark:hover:border-gray-700"
                                }`}
                            >
                                <div className="p-4 sm:p-4.5 flex items-center justify-between">
                                    <div className="flex items-center gap-3.5">
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            checked={paymentMethod === "wallet"}
                                            onChange={() => setPaymentMethod("wallet")}
                                            className="w-4 h-4 text-amber-500 focus:ring-amber-400 cursor-pointer accent-amber-500"
                                        />
                                        <div>
                                            <p className="font-bold text-gray-900 dark:text-white text-sm">
                                                Digital Wallets & Pay Later
                                            </p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                Paytm Wallet, PhonePe, Amazon Pay, MobiKwik, Simpl
                                            </p>
                                        </div>
                                    </div>
                                    <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300">
                                        <FaWallet size={16} />
                                    </div>
                                </div>

                                {paymentMethod === "wallet" && (
                                    <div
                                        className="px-4 pb-4 pt-2 sm:px-6 sm:pb-5 border-t border-amber-500/20 space-y-2 animate-fade-in"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        {WALLETS.map((w) => (
                                            <label
                                                key={w.id}
                                                className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                                                    selectedWallet === w.id
                                                        ? "border-amber-500 bg-amber-500/10 shadow-sm"
                                                        : "border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#111827] hover:border-gray-300 dark:hover:border-gray-700"
                                                }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <input
                                                        type="radio"
                                                        name="walletSelect"
                                                        checked={selectedWallet === w.id}
                                                        onChange={() => setSelectedWallet(w.id)}
                                                        className="w-3.5 h-3.5 accent-amber-500"
                                                    />
                                                    <div>
                                                        <p className="font-bold text-gray-900 dark:text-white text-xs">
                                                            {w.name}
                                                        </p>
                                                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                                            {w.desc}
                                                        </p>
                                                    </div>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* OPTION F: Razorpay Gateway Popup */}
                            <div
                                onClick={() => setPaymentMethod("razorpay")}
                                className={`rounded-2xl border transition-all cursor-pointer overflow-hidden ${
                                    paymentMethod === "razorpay"
                                        ? "border-amber-500 bg-amber-500/5 dark:bg-amber-500/10 shadow-md ring-1 ring-amber-500/30"
                                        : "border-gray-200 dark:border-gray-800/90 bg-white dark:bg-[#0b0f17]/50 hover:border-gray-300 dark:hover:border-gray-700"
                                }`}
                            >
                                <div className="p-4 sm:p-4.5 flex items-center justify-between">
                                    <div className="flex items-center gap-3.5">
                                        <input
                                            type="radio"
                                            name="paymentMethod"
                                            checked={paymentMethod === "razorpay"}
                                            onChange={() => setPaymentMethod("razorpay")}
                                            className="w-4 h-4 text-amber-500 focus:ring-amber-400 cursor-pointer accent-amber-500"
                                        />
                                        <div>
                                            <p className="font-bold text-gray-900 dark:text-white text-sm">
                                                All-In-One Gateway (Razorpay Popup)
                                            </p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                Opens standard dialog with all cards, netbanking, EMI & international modes
                                            </p>
                                        </div>
                                    </div>
                                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400">
                                        <FaShieldAlt size={16} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 3. Order Items Preview */}
                    <div className="qk-card p-6 sm:p-7 border-gray-200 dark:border-gray-800/90 shadow-xl">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200 dark:border-gray-800">
                            <h2 className="font-extrabold text-gray-900 dark:text-white text-base tracking-tight">
                                3. Order Items ({cart.length})
                            </h2>
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-mono">
                                Standard Insured Delivery
                            </span>
                        </div>
                        <div className="space-y-3">
                            {cart.map((item) => (
                                <div
                                    key={item.product?._id}
                                    className="flex items-center gap-4 p-3.5 rounded-xl bg-gray-50 dark:bg-[#0b0f17]/80 border border-gray-200 dark:border-gray-800/80"
                                >
                                    <div className="w-16 h-16 rounded-lg bg-gradient-to-b from-gray-100 to-gray-200 dark:from-[#161f30]/60 dark:to-[#0b0f17] p-1.5 flex items-center justify-center shrink-0 border border-gray-200 dark:border-gray-800">
                                        <img
                                            src={item.product?.images?.[0]}
                                            alt=""
                                            className="max-h-full max-w-full object-contain filter drop-shadow"
                                        />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-gray-900 dark:text-white text-sm truncate">
                                            {item.product?.name}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                            Qty: <span className="font-mono text-gray-900 dark:text-white">{item.qty}</span> · ₹{item.product?.price?.toLocaleString("en-IN")} each
                                        </p>
                                    </div>
                                    <p className="font-extrabold text-gray-900 dark:text-white text-base gold-gradient-text shrink-0">
                                        ₹{((item.product?.price ?? 0) * item.qty).toLocaleString("en-IN")}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Column: Checkout Summary Card */}
                <div className="qk-card p-6 sm:p-7 sticky top-24 border-gray-200 dark:border-amber-500/30 shadow-2xl">
                    <div className="flex items-center gap-2 mb-5">
                        <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-amber-400 to-amber-600 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                        <h2 className="font-extrabold text-gray-900 dark:text-white text-base tracking-tight">
                            Payment Breakdown
                        </h2>
                    </div>

                    <div className="space-y-3 text-sm pb-5 border-b border-gray-200 dark:border-gray-800">
                        <div className="flex justify-between text-gray-600 dark:text-gray-400">
                            <span>Item Subtotal ({cart.length} items)</span>
                            <span className="font-mono text-gray-900 dark:text-white">
                                ₹{totalPrice.toLocaleString("en-IN")}
                            </span>
                        </div>
                        <div className="flex justify-between text-gray-600 dark:text-gray-400">
                            <span>Shipping & Handling</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold uppercase text-xs">
                                Free
                            </span>
                        </div>
                        <div className="flex justify-between text-gray-600 dark:text-gray-400">
                            <span>GST / Taxes</span>
                            <span className="text-gray-500 dark:text-gray-400 text-xs">Inclusive</span>
                        </div>
                        <div className="flex justify-between text-gray-600 dark:text-gray-400 text-xs">
                            <span>Selected Method</span>
                            <span className="font-bold text-amber-600 dark:text-amber-400 text-right truncate max-w-[150px]">
                                {getDescriptivePaymentMethod()}
                            </span>
                        </div>
                    </div>

                    <div className="pt-4 pb-6 flex items-baseline justify-between">
                        <span className="font-bold text-gray-900 dark:text-white text-base">Total Due</span>
                        <span className="text-2xl font-black gold-gradient-text">
                            ₹{totalPrice.toLocaleString("en-IN")}
                        </span>
                    </div>

                    {/* Dynamic Action Button */}
                    <button
                        onClick={handlePlaceOrder}
                        disabled={loading || cart.length === 0}
                        className="qk-btn-primary w-full py-3.5 text-xs uppercase tracking-wider font-extrabold flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
                    >
                        {paymentMethod === "cod" ? (
                            <>
                                <FaMoneyBillWave size={14} />
                                {loading ? "Confirming Order..." : `Place Order (COD) • ₹${totalPrice.toLocaleString("en-IN")}`}
                            </>
                        ) : paymentMethod === "upi" ? (
                            <>
                                <SiGooglepay size={16} />
                                {loading ? "Connecting UPI..." : `Pay ₹${totalPrice.toLocaleString("en-IN")} via UPI`}
                            </>
                        ) : paymentMethod === "card" ? (
                            <>
                                <FaCreditCard size={14} />
                                {loading ? "Processing..." : `Pay ₹${totalPrice.toLocaleString("en-IN")} with Card`}
                            </>
                        ) : paymentMethod === "netbanking" ? (
                            <>
                                <FaUniversity size={14} />
                                {loading ? "Connecting Bank..." : `Pay via Net Banking • ₹${totalPrice.toLocaleString("en-IN")}`}
                            </>
                        ) : paymentMethod === "wallet" ? (
                            <>
                                <FaWallet size={14} />
                                {loading ? "Connecting Wallet..." : `Pay with Wallet • ₹${totalPrice.toLocaleString("en-IN")}`}
                            </>
                        ) : (
                            <>
                                <FaCreditCard size={14} />
                                {loading ? "Initializing..." : `Pay ₹${totalPrice.toLocaleString("en-IN")} via Razorpay`}
                            </>
                        )}
                    </button>

                    <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-800/80 text-center space-y-1.5">
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium flex items-center justify-center gap-1.5">
                            <FaShieldAlt size={11} className="text-emerald-500" /> 100% Buyer Protection & Encrypted
                        </p>
                        <p className="text-[10px] text-gray-400 dark:text-gray-500 font-mono">
                            UPI · Cards · Net Banking · Wallets · COD
                        </p>
                    </div>
                </div>
            </div>
        </PageLayout>
    );
};

export default Checkout;
