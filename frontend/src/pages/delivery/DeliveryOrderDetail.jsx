import { useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import API from "../../services/api";
import { showSuccess, showError } from "../../utils/toast";
import DeliveryLayout from "../../components/DeliveryLayout";
import DeliveryTimeline from "../../components/DeliveryTimeline";
import {
    FaArrowLeft,
    FaPhone,
    FaMapMarkerAlt,
    FaBox,
    FaCheckCircle,
    FaMoneyBillWave,
    FaKey,
    FaTimesCircle,
    FaShippingFast,
    FaExclamationTriangle,
} from "react-icons/fa";

const DeliveryOrderDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [partnerAvailability, setPartnerAvailability] = useState("online");

    // OTP Modal State
    const [showOtpModal, setShowOtpModal] = useState(searchParams.get("action") === "verify");
    const [otp, setOtp] = useState("");
    const [verifying, setVerifying] = useState(false);

    // Failure Modal State
    const [showFailModal, setShowFailModal] = useState(false);
    const [failReason, setFailReason] = useState("Customer unavailable");
    const [failNotes, setFailNotes] = useState("");
    const [submittingFail, setSubmittingFail] = useState(false);

    const [actionLoading, setActionLoading] = useState(false);

    const fetchOrder = async () => {
        try {
            const { data } = await API.get(`/delivery/orders/${id}`);
            setOrder(data);
        } catch (err) {
            showError("Could not retrieve order details.");
            navigate("/delivery/orders");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrder();
    }, [id]);

    useEffect(() => {
        API.get("/delivery/profile", { silent: true })
            .then((res) => {
                if (res.data?.availabilityStatus) {
                    setPartnerAvailability(res.data.availabilityStatus);
                }
            })
            .catch(() => {});

        const onStatusChange = (e) => {
            if (e.detail) setPartnerAvailability(e.detail);
        };
        window.addEventListener("qk-delivery-status-changed", onStatusChange);
        return () => window.removeEventListener("qk-delivery-status-changed", onStatusChange);
    }, []);

    const handleAccept = async () => {
        if (partnerAvailability === "offline") {
            showError("You are currently offline. Please toggle duty to ONLINE in the top navigation to accept this shipment.");
            return;
        }
        setActionLoading(true);
        try {
            await API.post(`/delivery/orders/${id}/accept`);
            showSuccess("Order accepted! Head to the fulfillment hub for pickup.");
            fetchOrder();
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to accept shipment.");
        } finally {
            setActionLoading(false);
        }
    };

    const handlePickup = async () => {
        setActionLoading(true);
        try {
            await API.post(`/delivery/orders/${id}/pickup`);
            showSuccess("Pickup verified! Ready for transit.");
            fetchOrder();
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to confirm pickup.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleStartDelivery = async () => {
        setActionLoading(true);
        try {
            await API.post(`/delivery/orders/${id}/start`);
            showSuccess("Out for delivery! A 6-digit verification code has been dispatched to the customer's email.");
            fetchOrder();
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to start delivery transit.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        if (!otp || otp.trim().length !== 6) {
            showError("Please enter the 6-digit customer delivery OTP.");
            return;
        }

        setVerifying(true);
        try {
            const { data } = await API.post(`/delivery/orders/${id}/verify-delivery`, { otp });
            showSuccess(data.msg || "Order delivered successfully!");
            setShowOtpModal(false);
            setOtp("");
            fetchOrder();
        } catch (err) {
            showError(err.response?.data?.msg || "Invalid delivery OTP. Please verify with customer.");
        } finally {
            setVerifying(false);
        }
    };

    const handleMarkFailed = async (e) => {
        e.preventDefault();
        setSubmittingFail(true);
        try {
            const { data } = await API.post(`/delivery/orders/${id}/fail`, {
                reason: failReason,
                notes: failNotes,
            });
            showSuccess(data.msg || "Delivery failure logged.");
            setShowFailModal(false);
            fetchOrder();
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to log delivery attempt status.");
        } finally {
            setSubmittingFail(false);
        }
    };

    if (loading) {
        return (
            <DeliveryLayout title="Shipment Details">
                <div className="qk-card p-12 text-center text-gray-500 animate-pulse">
                    Loading order manifest...
                </div>
            </DeliveryLayout>
        );
    }

    if (!order) return null;

    const isCod = order.paymentMethod === "Cash on Delivery" || order.paymentMethod === "COD";
    const st = order.deliveryStatus || "unassigned";
    const phone = order.shippingAddress?.phone || "";
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${order.shippingAddress?.address || ""}, ${order.shippingAddress?.city || ""} ${order.shippingAddress?.postalCode || ""}`
    )}`;

    return (
        <DeliveryLayout
            title={`Order Manifest #${order._id.slice(-6)}`}
            subtitle="Customer details, delivery address, items, and verification workflow"
        >
            <button
                onClick={() => navigate("/delivery/orders")}
                className="mb-6 flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-gray-400 hover:text-amber-500 transition-colors"
            >
                <FaArrowLeft size={11} /> Back to My Shipments
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left 2 Cols: Customer & Items */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Customer Destination Card */}
                    <div className="qk-card p-6 border-gray-200 dark:border-gray-800 shadow-md">
                        <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                    Delivery Destination
                                </span>
                                <h2 className="text-xl font-extrabold text-gray-900 dark:text-white mt-0.5">
                                    {order.user?.name || "Customer"}
                                </h2>
                            </div>

                            <div className="flex items-center gap-2">
                                {phone && (
                                    <a
                                        href={`tel:${phone}`}
                                        className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-md transition-all"
                                    >
                                        <FaPhone size={12} />
                                        <span>Call</span>
                                    </a>
                                )}
                                <a
                                    href={mapsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 dark:bg-gray-800 dark:hover:bg-gray-700 text-white text-xs font-bold shadow-md transition-all"
                                >
                                    <FaMapMarkerAlt size={12} className="text-red-500" />
                                    <span>Google Maps</span>
                                </a>
                            </div>
                        </div>

                        <div className="mt-4 space-y-2 text-sm">
                            <p className="text-gray-700 dark:text-gray-300 font-medium">
                                📍 {order.shippingAddress?.address}
                            </p>
                            <p className="text-gray-500 dark:text-gray-400">
                                {order.shippingAddress?.city}, {order.shippingAddress?.postalCode},{" "}
                                {order.shippingAddress?.country || "India"}
                            </p>
                            {order.shippingAddress?.phone && (
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    📞 Contact: <span className="font-mono font-bold text-gray-900 dark:text-white">{order.shippingAddress.phone}</span>
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Order Package Contents */}
                    <div className="qk-card p-6 border-gray-200 dark:border-gray-800 shadow-md">
                        <h3 className="font-extrabold text-sm text-gray-900 dark:text-white uppercase tracking-wider mb-4 border-b border-gray-100 dark:border-gray-800 pb-2">
                            Package Manifest ({order.orderItems?.length || 0} products)
                        </h3>

                        <div className="divide-y divide-gray-100 dark:divide-gray-800">
                            {order.orderItems?.map((item) => (
                                <div key={item._id} className="py-3 flex items-center justify-between gap-4">
                                    <div className="flex items-center gap-3">
                                        {item.image ? (
                                            <img
                                                src={item.image}
                                                alt={item.name}
                                                className="w-12 h-12 rounded-lg object-cover bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
                                            />
                                        ) : (
                                            <div className="w-12 h-12 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400">
                                                <FaBox size={16} />
                                            </div>
                                        )}
                                        <div>
                                            <p className="text-sm font-bold text-gray-900 dark:text-white">{item.name}</p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">Qty: {item.qty} × ₹{item.price}</p>
                                        </div>
                                    </div>
                                    <p className="text-sm font-black text-gray-900 dark:text-white">
                                        ₹{(item.price || 0) * (item.qty || 1)}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Reusable Delivery Timeline Component */}
                    <div className="qk-card p-6 border-gray-200 dark:border-gray-800 shadow-md">
                        <h3 className="font-extrabold text-sm text-gray-900 dark:text-white uppercase tracking-wider mb-2">
                            Delivery Lifecycle Tracking
                        </h3>
                        <DeliveryTimeline order={order} />
                    </div>
                </div>

                {/* Right Col: Payment Summary & Action Center */}
                <div className="space-y-6">
                    {/* Driver Delivery Payout Banner */}
                    <div className="qk-card p-5 border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-yellow-400/5 to-transparent shadow-md">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                                <FaMoneyBillWave /> Driver Payout
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 shadow-gold-sm">
                                ₹50.00 Fixed
                            </span>
                        </div>
                        <div className="flex items-baseline justify-between mt-1">
                            <div>
                                <p className="text-2xl font-black text-gray-900 dark:text-white gold-gradient-text">
                                    ₹50.00
                                </p>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                                    {st === "delivered"
                                        ? "✅ ₹50 credited to your driver wallet upon OTP confirmation."
                                        : "⏳ Will be credited automatically upon customer OTP verification."}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Financial / Payment Mode Banner */}
                    <div
                        className={`qk-card p-6 border shadow-md ${
                            isCod
                                ? "bg-amber-500/10 border-amber-500/40 text-amber-900 dark:text-amber-300"
                                : "bg-emerald-500/10 border-emerald-500/40 text-emerald-900 dark:text-emerald-300"
                        }`}
                    >
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-[10px] font-black uppercase tracking-wider">
                                {isCod ? "Cash on Delivery" : "Prepaid Online"}
                            </span>
                            <FaMoneyBillWave size={18} />
                        </div>
                        <p className="text-xs font-semibold mb-1">Total Billable Amount</p>
                        <p className="text-3xl font-black text-gray-900 dark:text-white">
                            ₹{order.totalPrice?.toLocaleString("en-IN")}
                        </p>
                        {isCod ? (
                            <p className="text-xs mt-2 text-amber-700 dark:text-amber-300/90 leading-relaxed font-medium">
                                ⚠️ <strong>Action Required:</strong> Collect exact cash or UPI payment of <strong>₹{order.totalPrice}</strong> from the customer prior to handing over the package.
                            </p>
                        ) : (
                            <p className="text-xs mt-2 text-emerald-700 dark:text-emerald-300/90 leading-relaxed font-medium">
                                ✅ Payment confirmed online via secure gateway. No cash collection required.
                            </p>
                        )}
                    </div>

                    {/* Action Hub */}
                    <div className="qk-card p-6 border-gray-200 dark:border-gray-800 shadow-md space-y-4">
                        <h3 className="font-extrabold text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Fulfillment Actions
                        </h3>

                        {st === "assigned" && (
                            partnerAvailability === "offline" ? (
                                <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-bold text-center">
                                    ⚠️ You are currently OFFLINE. Toggle duty to ONLINE in the top navigation to accept this shipment.
                                </div>
                            ) : (
                                <button
                                    disabled={actionLoading}
                                    onClick={handleAccept}
                                    className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 font-black text-xs uppercase tracking-wider shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all"
                                >
                                    {actionLoading ? "Processing..." : "Accept Delivery Assignment"}
                                </button>
                            )
                        )}

                        {st === "accepted" && (
                            <button
                                disabled={actionLoading}
                                onClick={handlePickup}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-black text-xs uppercase tracking-wider shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all"
                            >
                                {actionLoading ? "Processing..." : "Confirm Hub Package Pickup"}
                            </button>
                        )}

                        {st === "picked_up" && (
                            <button
                                disabled={actionLoading}
                                onClick={handleStartDelivery}
                                className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-black text-xs uppercase tracking-wider shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all"
                            >
                                {actionLoading ? "Processing..." : "Start Doorstep Transit (Issue OTP) 🚚"}
                            </button>
                        )}

                        {st === "out_for_delivery" && (
                            <div className="space-y-3">
                                <button
                                    onClick={() => setShowOtpModal(true)}
                                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-gray-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/20 hover:scale-[1.01] active:scale-[0.99] transition-all animate-pulse flex items-center justify-center gap-2"
                                >
                                    <FaKey size={14} />
                                    <span>Verify Customer Delivery OTP</span>
                                </button>

                                <button
                                    onClick={() => setShowFailModal(true)}
                                    className="w-full py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 text-xs font-bold transition-colors flex items-center justify-center gap-2"
                                >
                                    <FaExclamationTriangle size={13} />
                                    <span>Mark Delivery Failed</span>
                                </button>
                            </div>
                        )}

                        {st === "delivered" && (
                            <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs text-center font-bold">
                                🎉 This shipment has been successfully delivered and verified via customer OTP.
                            </div>
                        )}

                        {st === "failed" && (
                            <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-800 dark:text-red-300 text-xs text-center font-bold">
                                ⚠️ Delivery attempt failed ({order.deliveryFailureReason || "Unavailable"}). Awaiting admin reschedule.
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Modal: Customer Delivery OTP Verification */}
            {showOtpModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-md qk-card p-6 sm:p-8 border-amber-500/30 shadow-2xl relative overflow-hidden animate-scale-in">
                        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-400 to-teal-500" />

                        <div className="text-center mb-6">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto mb-3 shadow-sm">
                                <FaKey size={20} />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 dark:text-white">
                                Enter Customer Delivery OTP
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                Ask the customer for the 6-digit confirmation code sent to their email.
                            </p>
                        </div>

                        <form onSubmit={handleVerifyOtp} className="space-y-4">
                            <div>
                                <input
                                    type="text"
                                    maxLength={6}
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                                    placeholder="000000"
                                    autoFocus
                                    className="w-full text-center tracking-[12px] font-mono text-3xl font-black py-3 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-300 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-900 dark:text-white"
                                />
                            </div>

                            {isCod && (
                                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs text-center font-bold">
                                    💵 Ensure ₹{order.totalPrice} has been collected before submitting OTP!
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowOtpModal(false)}
                                    className="py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-bold hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={verifying || otp.length !== 6}
                                    className="py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-gray-950 font-black text-xs uppercase tracking-wider shadow-md disabled:opacity-50 hover:scale-[1.02] transition-transform"
                                >
                                    {verifying ? "Verifying..." : "Confirm Delivery"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Mark Delivery Failed */}
            {showFailModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-md qk-card p-6 sm:p-8 border-red-500/30 shadow-2xl relative overflow-hidden animate-scale-in">
                        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-red-500 to-rose-600" />

                        <div className="text-center mb-6">
                            <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-500 flex items-center justify-center mx-auto mb-3 shadow-sm">
                                <FaExclamationTriangle size={20} />
                            </div>
                            <h3 className="text-xl font-black text-gray-900 dark:text-white">
                                Mark Delivery Attempt Failed
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                Record why this shipment could not be completed.
                            </p>
                        </div>

                        <form onSubmit={handleMarkFailed} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Primary Reason *
                                </label>
                                <select
                                    value={failReason}
                                    onChange={(e) => setFailReason(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-300 dark:border-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 text-gray-900 dark:text-white"
                                >
                                    <option value="Customer unavailable">Customer unavailable / Premises locked</option>
                                    <option value="Incorrect address">Incorrect address / Unable to locate</option>
                                    <option value="Customer requested reschedule">Customer requested reschedule</option>
                                    <option value="Phone unreachable">Phone unreachable / Switched off</option>
                                    <option value="Delivery refused">Delivery refused by customer</option>
                                    <option value="Other">Other logistics exception</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Agent Notes (Optional)
                                </label>
                                <textarea
                                    value={failNotes}
                                    onChange={(e) => setFailNotes(e.target.value)}
                                    placeholder="Called customer 3 times, neighbor indicated out of town..."
                                    rows={3}
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-300 dark:border-gray-700 text-xs focus:outline-none focus:ring-2 focus:ring-red-500 text-gray-900 dark:text-white"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowFailModal(false)}
                                    className="py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-bold hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingFail}
                                    className="py-2.5 rounded-xl bg-red-600 text-white font-black text-xs uppercase tracking-wider shadow-md hover:bg-red-700 transition-colors disabled:opacity-50"
                                >
                                    {submittingFail ? "Logging..." : "Confirm Failure"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </DeliveryLayout>
    );
};

export default DeliveryOrderDetail;
