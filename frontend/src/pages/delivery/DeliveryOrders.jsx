import { useEffect, useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import API from "../../services/api";
import { showSuccess, showError } from "../../utils/toast";
import DeliveryLayout from "../../components/DeliveryLayout";
import {
    FaBox,
    FaPhone,
    FaMapMarkerAlt,
    FaCheck,
    FaTimes,
    FaShippingFast,
    FaCheckCircle,
    FaExclamationTriangle,
    FaTruck,
    FaArrowRight,
} from "react-icons/fa";

const statusBadges = {
    unassigned: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
    assigned: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30",
    accepted: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-300 dark:border-blue-500/30",
    pickup_pending: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-500/30",
    picked_up: "bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300 border border-teal-300 dark:border-teal-500/30",
    out_for_delivery: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 border border-purple-300 dark:border-purple-500/30 animate-pulse",
    delivered: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30",
    failed: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border border-red-300 dark:border-red-500/30",
};

const DeliveryOrders = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const currentTab = searchParams.get("tab") || "all";

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(null);
    const [partnerAvailability, setPartnerAvailability] = useState("online");
    const navigate = useNavigate();

    const fetchOrders = async (tab = currentTab) => {
        setLoading(true);
        try {
            const { data } = await API.get(`/delivery/orders?tab=${tab}`);
            setOrders(data || []);
        } catch {
            showError("Failed to fetch assigned shipments");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders(currentTab);
    }, [currentTab]);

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

    const handleAccept = async (orderId) => {
        if (partnerAvailability === "offline") {
            showError("You are currently offline. Please toggle duty to ONLINE before accepting orders.");
            return;
        }
        setActionLoading(orderId);
        try {
            await API.post(`/delivery/orders/${orderId}/accept`);
            showSuccess("Shipment accepted! Proceed to pickup.");
            fetchOrders(currentTab);
        } catch (err) {
            showError(err.response?.data?.msg || "Could not accept order");
        } finally {
            setActionLoading(null);
        }
    };

    const handlePickup = async (orderId) => {
        setActionLoading(orderId);
        try {
            await API.post(`/delivery/orders/${orderId}/pickup`);
            showSuccess("Package pickup confirmed!");
            fetchOrders(currentTab);
        } catch (err) {
            showError(err.response?.data?.msg || "Could not confirm pickup");
        } finally {
            setActionLoading(null);
        }
    };

    const handleStartDelivery = async (orderId) => {
        setActionLoading(orderId);
        try {
            await API.post(`/delivery/orders/${orderId}/start`);
            showSuccess("Out for delivery! Customer OTP dispatched.");
            fetchOrders(currentTab);
        } catch (err) {
            showError(err.response?.data?.msg || "Could not initiate doorstep transit");
        } finally {
            setActionLoading(null);
        }
    };

    const tabs = [
        { key: "all", label: "All Runs" },
        { key: "new", label: "New Assigned" },
        { key: "accepted", label: "Accepted" },
        { key: "out_for_delivery", label: "Out for Delivery" },
        { key: "delivered", label: "Delivered" },
        { key: "failed", label: "Failed" },
    ];

    return (
        <DeliveryLayout
            title="My Shipments & Runs"
            subtitle="Manage your assigned deliveries, update statuses, and verify OTPs"
        >
            {/* Filter Tabs */}
            <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
                {tabs.map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => setSearchParams({ tab: key })}
                        className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                            currentTab === key
                                ? "bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 shadow-md shadow-amber-500/20"
                                : "bg-white dark:bg-[#111827] text-gray-700 dark:text-gray-400 border border-gray-200 dark:border-gray-800 hover:border-amber-500/40"
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {/* Offline Alert Banner */}
            {partnerAvailability === "offline" && (
                <div className="mb-5 p-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center justify-between shadow-sm">
                    <span>⚠️ You are currently <strong>OFFLINE</strong>. New order assignments cannot be accepted until you switch your duty toggle to <strong>ONLINE</strong> in the header or dashboard.</span>
                </div>
            )}

            {loading ? (
                <div className="qk-card p-12 text-center text-gray-500 dark:text-gray-400 animate-pulse border-gray-200 dark:border-gray-800">
                    Loading assigned shipments...
                </div>
            ) : orders.length === 0 ? (
                <div className="qk-card p-14 text-center border-gray-200 dark:border-gray-800">
                    <p className="text-4xl mb-3">📦</p>
                    <p className="text-gray-900 dark:text-white font-bold">No deliveries in this queue.</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        When logistics dispatch assigns packages to your vehicle, they will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {orders.map((order) => {
                        const isCod = order.paymentMethod === "Cash on Delivery" || order.paymentMethod === "COD";
                        const st = order.deliveryStatus || "unassigned";
                        const phone = order.shippingAddress?.phone || "";
                        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            `${order.shippingAddress?.address || ""}, ${order.shippingAddress?.city || ""} ${order.shippingAddress?.postalCode || ""}`
                        )}`;

                        return (
                            <div
                                key={order._id}
                                className="qk-card p-5 border-gray-200 dark:border-gray-800 shadow-md hover:border-amber-500/40 transition-all"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3 mb-3 pb-3 border-b border-gray-100 dark:border-gray-800">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                                    statusBadges[st] || statusBadges.unassigned
                                                }`}
                                            >
                                                {st.replace("_", " ")}
                                            </span>
                                            <span className="text-[11px] text-gray-500 dark:text-gray-400 font-mono">
                                                ID: #{order._id.slice(-6)}
                                            </span>
                                        </div>
                                        <p className="text-base font-extrabold text-gray-900 dark:text-white mt-1">
                                            {order.user?.name || "Customer"}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-lg font-black text-gray-900 dark:text-white gold-gradient-text">
                                            ₹{order.totalPrice}
                                        </p>
                                        <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 block">
                                            {isCod ? "Cash on Delivery" : "Prepaid Online"}
                                        </span>
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-400/30 mt-1">
                                            💰 Driver Payout: ₹50
                                        </span>
                                    </div>
                                </div>

                                {/* Destination & Items */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 text-xs">
                                    <div>
                                        <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                                            Delivery Address
                                        </p>
                                        <p className="text-gray-800 dark:text-gray-200 leading-relaxed font-medium">
                                            {order.shippingAddress?.address}, {order.shippingAddress?.city} - {order.shippingAddress?.postalCode}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                                            Package Contents ({order.orderItems?.length || 1} items)
                                        </p>
                                        <p className="text-gray-600 dark:text-gray-400 line-clamp-2">
                                            {order.orderItems?.map((i) => `${i.name} (x${i.qty})`).join(", ")}
                                        </p>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                                    <div className="flex items-center gap-2">
                                        {phone && (
                                            <a
                                                href={`tel:${phone}`}
                                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold transition-colors"
                                            >
                                                <FaPhone size={11} className="text-emerald-500" />
                                                <span>Call</span>
                                            </a>
                                        )}
                                        <a
                                            href={mapsUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold transition-colors"
                                        >
                                            <FaMapMarkerAlt size={11} className="text-red-500" />
                                            <span>Maps</span>
                                        </a>
                                        <button
                                            onClick={() => navigate(`/delivery/orders/${order._id}`)}
                                            className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold"
                                        >
                                            View Details
                                        </button>
                                    </div>

                                    {/* Workflow Progression Button */}
                                    <div className="flex items-center gap-2">
                                        {st === "assigned" && (
                                            partnerAvailability === "offline" ? (
                                                <span
                                                    title="Toggle duty to ONLINE in header to accept orders"
                                                    className="px-3 py-1.5 rounded-xl bg-gray-200 dark:bg-gray-800 text-gray-500 dark:text-gray-400 text-xs font-bold border border-gray-300 dark:border-gray-700 cursor-not-allowed select-none"
                                                >
                                                    Offline (Turn Duty ON)
                                                </span>
                                            ) : (
                                                <button
                                                    disabled={actionLoading === order._id}
                                                    onClick={() => handleAccept(order._id)}
                                                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 font-black text-xs uppercase tracking-wider shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
                                                >
                                                    {actionLoading === order._id ? "Processing..." : "Accept Shipment"}
                                                </button>
                                            )
                                        )}

                                        {st === "accepted" && (
                                            <button
                                                disabled={actionLoading === order._id}
                                                onClick={() => handlePickup(order._id)}
                                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-black text-xs uppercase tracking-wider shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
                                            >
                                                {actionLoading === order._id ? "Processing..." : "Confirm Hub Pickup"}
                                            </button>
                                        )}

                                        {st === "picked_up" && (
                                            <button
                                                disabled={actionLoading === order._id}
                                                onClick={() => handleStartDelivery(order._id)}
                                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-black text-xs uppercase tracking-wider shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
                                            >
                                                {actionLoading === order._id ? "Processing..." : "Depart for Delivery 🚚"}
                                            </button>
                                        )}

                                        {st === "out_for_delivery" && (
                                            <button
                                                onClick={() => navigate(`/delivery/orders/${order._id}?action=verify`)}
                                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-gray-950 font-black text-xs uppercase tracking-wider shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all animate-pulse"
                                            >
                                                Verify Customer OTP 🔑
                                            </button>
                                        )}

                                        {st === "delivered" && (
                                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                                <FaCheckCircle size={14} /> Delivered
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </DeliveryLayout>
    );
};

export default DeliveryOrders;
