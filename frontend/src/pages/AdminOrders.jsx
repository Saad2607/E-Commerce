import { useEffect, useState, useMemo } from "react";
import API from "../services/api";
import { showSuccess, showError } from "../utils/toast";
import AdminLayout from "../components/AdminLayout";
import DeliveryTimeline from "../components/DeliveryTimeline";
import {
    FaBox,
    FaUser,
    FaRupeeSign,
    FaClock,
    FaCheckCircle,
    FaMoneyBillWave,
    FaTruck,
    FaUserCheck,
    FaChevronDown,
    FaChevronUp,
    FaExchangeAlt,
    FaCalendarAlt,
} from "react-icons/fa";

const statusColors = {
    Pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    Shipped: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    "Out for Delivery": "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    Delivered: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
};

const formatDate = (date) => {
    if (!date) return "Recent";
    return new Date(date).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    });
};

const isNewOrder = (date) => {
    if (!date) return false;
    const diffHours = (Date.now() - new Date(date).getTime()) / (1000 * 60 * 60);
    return diffHours < 24;
};

const AdminOrders = () => {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState("all");

    // Delivery Partner Assignment Modal
    const [assignModalOrder, setAssignModalOrder] = useState(null);
    const [availablePartners, setAvailablePartners] = useState([]);
    const [selectedPartnerId, setSelectedPartnerId] = useState("");
    const [estDate, setEstDate] = useState("");
    const [assignNotes, setAssignNotes] = useState("");
    const [assigning, setAssigning] = useState(false);

    // Expandable timeline map
    const [expandedTimelines, setExpandedTimelines] = useState({});

    const fetchOrders = async () => {
        try {
            const { data } = await API.get("/orders");
            const sorted = [...(data || [])].sort(
                (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
            );
            setOrders(sorted);
        } catch {
            showError("Failed to load orders");
        } finally {
            setLoading(false);
        }
    };

    const fetchAvailablePartners = async () => {
        try {
            const { data } = await API.get("/admin/delivery-partners?status=active");
            setAvailablePartners(data || []);
        } catch {
            // Partners fetch fallback
        }
    };

    useEffect(() => {
        fetchOrders();
        fetchAvailablePartners();
    }, []);

    const updateStatus = async (id, status) => {
        try {
            await API.put(`/orders/${id}`, { status });
            showSuccess("Status updated ✅");
            fetchOrders();
        } catch {
            showError("Error updating status");
        }
    };

    const toggleTimeline = (id) => {
        setExpandedTimelines((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const handleOpenAssignModal = (order) => {
        setAssignModalOrder(order);
        setSelectedPartnerId(order.deliveryPartner?.partnerId?._id || "");
        setEstDate(
            order.estimatedDeliveryDate
                ? new Date(order.estimatedDeliveryDate).toISOString().split("T")[0]
                : ""
        );
        setAssignNotes(order.deliveryNotes || "");
    };

    const handleAssignSubmit = async (e) => {
        e.preventDefault();
        if (!selectedPartnerId) {
            showError("Please select an active delivery partner.");
            return;
        }

        const chosen = availablePartners.find((p) => p._id === selectedPartnerId);
        if (chosen && chosen.availabilityStatus !== "online") {
            showError(`Cannot assign: ${chosen.fullName} is currently OFFLINE. Only online partners can receive dispatches.`);
            return;
        }

        setAssigning(true);
        try {
            const isReassign = Boolean(assignModalOrder.deliveryPartner?.partnerId);
            const endpoint = isReassign
                ? `/admin/orders/${assignModalOrder._id}/reassign-delivery`
                : `/admin/orders/${assignModalOrder._id}/assign-delivery`;

            const { data } = await API.post(endpoint, {
                partnerId: selectedPartnerId,
                estimatedDeliveryDate: estDate || undefined,
                notes: assignNotes,
            });

            showSuccess(data.msg || "Delivery partner assigned successfully!");
            setAssignModalOrder(null);
            fetchOrders();
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to assign delivery partner.");
        } finally {
            setAssigning(false);
        }
    };

    const filtered = useMemo(() => {
        return orders
            .filter((o) => {
                const isCod = o.paymentMethod === "Cash on Delivery" || o.paymentMethod === "COD";
                if (filter === "paid") return o.isPaid && !isCod;
                if (filter === "cod") return isCod;
                if (filter === "unpaid") return !o.isPaid && !isCod;
                if (filter === "pending") return o.status === "Pending";
                if (filter === "delivered") return o.status === "Delivered";
                if (filter === "unassigned") return !o.deliveryPartner?.partnerId && o.status !== "Delivered";
                return true;
            })
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }, [orders, filter]);

    const stats = {
        total: orders.length,
        paid: orders.filter((o) => o.isPaid).length,
        cod: orders.filter((o) => o.paymentMethod === "Cash on Delivery" || o.paymentMethod === "COD").length,
        revenue: orders.filter((o) => o.isPaid).reduce((s, o) => s + (o.totalPrice || 0), 0),
        unassigned: orders.filter((o) => !o.deliveryPartner?.partnerId && o.status !== "Delivered").length,
    };

    return (
        <AdminLayout
            title="Order Management & Dispatch"
            subtitle="Monitor incoming orders, assign delivery fleet partners, and track fulfillment"
        >
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-7">
                {[
                    { label: "Total Orders", value: stats.total, icon: FaBox, color: "bg-blue-500/15 text-blue-500 border border-blue-500/30" },
                    { label: "Needs Dispatch", value: stats.unassigned, icon: FaTruck, color: "bg-purple-500/15 text-purple-500 border border-purple-500/30" },
                    { label: "COD Orders", value: stats.cod, icon: FaMoneyBillWave, color: "bg-amber-500/15 text-amber-500 border border-amber-500/30" },
                    { label: "Settled Revenue", value: `₹${stats.revenue.toLocaleString("en-IN")}`, icon: FaRupeeSign, color: "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30" },
                ].map(({ label, value, icon: Icon, color }) => (
                    <div key={label} className="qk-card p-5 flex items-center gap-4 border-gray-200 dark:border-gray-800/90 shadow-xl">
                        <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center shrink-0 shadow-sm`}>
                            <Icon size={19} />
                        </div>
                        <div>
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wider">{label}</p>
                            <p className="text-2xl font-black text-gray-900 dark:text-white mt-0.5 gold-gradient-text">{value}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Filter Pills */}
            <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
                {[
                    { key: "all", label: `All Orders (${orders.length})` },
                    { key: "unassigned", label: `Needs Driver (${stats.unassigned})` },
                    { key: "paid", label: "Paid Online" },
                    { key: "cod", label: `Cash on Delivery (${stats.cod})` },
                    { key: "delivered", label: "Delivered" },
                ].map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => setFilter(key)}
                        className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                            filter === key
                                ? "bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 shadow-md shadow-amber-500/20"
                                : "bg-white dark:bg-[#111827]/90 text-gray-700 dark:text-gray-400 border border-gray-200 dark:border-gray-800 hover:border-amber-500/40"
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {loading ? (
                <div className="qk-card p-12 text-center text-gray-500 dark:text-gray-400 animate-pulse border-gray-200 dark:border-gray-800">
                    Loading order registry...
                </div>
            ) : filtered.length === 0 ? (
                <div className="qk-card p-16 text-center border-gray-200 dark:border-amber-500/20">
                    <p className="text-4xl mb-3">📦</p>
                    <p className="text-gray-500 dark:text-gray-400 font-medium">No customer orders matching this filter.</p>
                </div>
            ) : (
                <div className="space-y-5">
                    {filtered.map((order, index) => {
                        const isLatest = index === 0;
                        const isRecent = isNewOrder(order.createdAt);
                        const isCod = order.paymentMethod === "Cash on Delivery" || order.paymentMethod === "COD";
                        const assignedPartner = order.deliveryPartner?.partnerId;
                        const hasDriver = Boolean(assignedPartner);
                        const isExpanded = Boolean(expandedTimelines[order._id]);

                        return (
                            <div
                                key={order._id}
                                className={`qk-card overflow-hidden border transition-all duration-200 shadow-xl ${
                                    isLatest
                                        ? "border-amber-500/40 dark:border-amber-500/40 ring-1 ring-amber-500/20"
                                        : "border-gray-200 dark:border-gray-800/90"
                                }`}
                            >
                                {/* Order Header */}
                                <div className="bg-gradient-to-r from-amber-500/10 via-gray-50 to-gray-50 dark:via-[#111827] dark:to-[#111827] px-4 sm:px-6 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-gray-800">
                                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold uppercase tracking-wider">
                                            Order ID
                                        </span>
                                        <p className="font-mono text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
                                            {order._id}
                                        </p>
                                        {isLatest && (
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500 text-gray-950 animate-pulse">
                                                Newest
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 font-mono">
                                            <FaClock size={11} className="text-amber-500" />
                                            {formatDate(order.createdAt)}
                                        </span>
                                        <span className={`qk-badge ${statusColors[order.status] || statusColors.Pending}`}>
                                            {order.status}
                                        </span>
                                    </div>
                                </div>

                                <div className="p-4 sm:p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5 pb-5 border-b border-gray-200 dark:border-gray-800">
                                        {/* Customer Account */}
                                        <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#0b0f17]/80 border border-gray-200 dark:border-gray-800">
                                            <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold flex items-center gap-1.5">
                                                <FaUser size={11} className="text-amber-600 dark:text-amber-400" /> Customer
                                            </p>
                                            <p className="font-bold text-gray-900 dark:text-white text-sm mt-1">
                                                {order.user?.name || "Customer"}
                                            </p>
                                            <p className="text-xs text-amber-600 dark:text-amber-400/80 font-mono mt-0.5 truncate">
                                                {order.user?.email}
                                            </p>
                                            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 truncate">
                                                📍 {order.shippingAddress?.address}, {order.shippingAddress?.city}
                                            </p>
                                        </div>

                                        {/* Payment Summary */}
                                        <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#0b0f17]/80 border border-gray-200 dark:border-gray-800 flex flex-col justify-between">
                                            <div>
                                                <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">
                                                    Payment Method
                                                </p>
                                                <p className="font-bold text-gray-900 dark:text-white text-xs mt-1">
                                                    {order.isPaid
                                                        ? `✅ Paid (${order.paymentMethod || "Online"})`
                                                        : isCod
                                                          ? "💵 Cash on Delivery (Due)"
                                                          : "⏳ Unpaid / Pending"}
                                                </p>
                                            </div>
                                            <div className="text-right mt-2">
                                                <p className="text-xl font-black text-gray-900 dark:text-white gold-gradient-text">
                                                    ₹{order.totalPrice?.toLocaleString("en-IN")}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Logistics Dispatch Partner Card */}
                                        <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-[#0b0f17]/80 border border-gray-200 dark:border-gray-800 flex flex-col justify-between">
                                            <div>
                                                <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold flex items-center justify-between">
                                                    <span>Delivery Partner</span>
                                                    <span className="font-mono text-amber-600 dark:text-amber-400 uppercase">
                                                        {order.deliveryStatus || "unassigned"}
                                                    </span>
                                                </p>
                                                {hasDriver ? (
                                                    <div className="mt-1">
                                                        <p className="font-bold text-gray-900 dark:text-white text-xs">
                                                            {assignedPartner.fullName}
                                                        </p>
                                                        <p className="text-[11px] text-gray-500 dark:text-gray-400 font-mono">
                                                            {assignedPartner.vehicleType} · {assignedPartner.vehicleNumber}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <p className="text-xs text-amber-600 dark:text-amber-400 font-bold mt-1">
                                                        ⚠️ Unassigned Driver
                                                    </p>
                                                )}
                                            </div>

                                            <div className="mt-3 flex items-center gap-2">
                                                {order.status !== "Delivered" && (
                                                    <button
                                                        onClick={() => handleOpenAssignModal(order)}
                                                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all ${
                                                            hasDriver
                                                                ? "bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200"
                                                                : "bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 font-black shadow-sm"
                                                        }`}
                                                    >
                                                        {hasDriver ? "Reassign Agent" : "Assign Driver 🚚"}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Bar & Timeline Toggle */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4 p-3 rounded-xl bg-gray-50 dark:bg-[#0b0f17]/90 border border-gray-200 dark:border-gray-800">
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                                                Status:
                                            </span>
                                            <select
                                                value={order.status}
                                                onChange={(e) => updateStatus(order._id, e.target.value)}
                                                className="qk-input w-auto text-xs font-bold py-1 px-2.5"
                                            >
                                                <option>Pending</option>
                                                <option>Shipped</option>
                                                <option>Out for Delivery</option>
                                                <option>Delivered</option>
                                            </select>
                                        </div>

                                        <button
                                            onClick={() => toggleTimeline(order._id)}
                                            className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1.5"
                                        >
                                            <span>{isExpanded ? "Hide Tracking" : "Full Timeline"}</span>
                                            {isExpanded ? <FaChevronUp size={10} /> : <FaChevronDown size={10} />}
                                        </button>
                                    </div>

                                    {/* Expandable Lifecycle Timeline */}
                                    {isExpanded && (
                                        <div className="mb-4 p-4 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800">
                                            <DeliveryTimeline order={order} />
                                        </div>
                                    )}

                                    {/* Order Items */}
                                    <div className="space-y-2">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                            Products ({order.orderItems?.length || 0})
                                        </p>
                                        {order.orderItems?.map((item) => (
                                            <div
                                                key={item._id}
                                                className="flex items-center gap-3 p-2 rounded-lg bg-gray-50 dark:bg-[#0b0f17]/60 border border-gray-200 dark:border-gray-800/80 text-xs"
                                            >
                                                <img
                                                    src={item.image || item.product?.images?.[0]}
                                                    alt=""
                                                    className="w-10 h-10 object-contain rounded bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-0.5"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-bold text-gray-900 dark:text-white truncate">
                                                        {item.name || item.product?.name}
                                                    </p>
                                                    <p className="text-gray-500 text-[11px]">
                                                        Qty: {item.qty} · ₹{item.price?.toLocaleString("en-IN")}
                                                    </p>
                                                </div>
                                                <p className="font-black text-gray-900 dark:text-white">
                                                    ₹{((item.price || 0) * item.qty).toLocaleString("en-IN")}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal: Assign Delivery Partner */}
            {assignModalOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-lg qk-card p-6 border-amber-500/30 shadow-2xl relative overflow-hidden animate-scale-in">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                            <div>
                                <h3 className="font-black text-lg text-gray-900 dark:text-white">
                                    Assign Delivery Fleet Driver
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Order #{assignModalOrder._id.slice(-6)} · {assignModalOrder.shippingAddress?.city}
                                </p>
                            </div>
                            <button
                                onClick={() => setAssignModalOrder(null)}
                                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleAssignSubmit} className="space-y-4 py-4 text-xs">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                                    Select Approved Delivery Partner *
                                </label>

                                {availablePartners.length === 0 ? (
                                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-center font-bold">
                                        No active delivery partners currently approved. Please approve a driver from the Delivery Fleet section.
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {availablePartners.every((p) => p.availabilityStatus !== "online") && (
                                            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-400 text-xs font-semibold mb-2">
                                                ⚠️ <strong>All Delivery Partners are Offline:</strong> None of the approved fleet drivers are currently online. Drivers must toggle duty to <strong>ONLINE</strong> in their delivery portal before receiving new assignments.
                                            </div>
                                        )}
                                        <div className="max-h-52 overflow-y-auto space-y-2 border border-gray-200 dark:border-gray-800 rounded-xl p-2">
                                            {availablePartners.map((partner) => {
                                                const isOnline = partner.availabilityStatus === "online";
                                                return (
                                                    <label
                                                        key={partner._id}
                                                        className={`flex items-center justify-between p-2.5 rounded-lg border transition-colors ${
                                                            !isOnline
                                                                ? "opacity-50 cursor-not-allowed bg-gray-50/60 dark:bg-gray-900/40 border-gray-200 dark:border-gray-800"
                                                                : selectedPartnerId === partner._id
                                                                  ? "bg-amber-500/15 border-amber-500/50 cursor-pointer"
                                                                  : "border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/40 cursor-pointer"
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-2.5">
                                                            <input
                                                                type="radio"
                                                                name="partnerSelect"
                                                                value={partner._id}
                                                                disabled={!isOnline}
                                                                checked={selectedPartnerId === partner._id}
                                                                onChange={() => isOnline && setSelectedPartnerId(partner._id)}
                                                                className="text-amber-500 focus:ring-amber-400 disabled:opacity-30"
                                                            />
                                                            <div>
                                                                <p className="font-bold text-gray-900 dark:text-white">
                                                                    {partner.fullName}
                                                                </p>
                                                                <p className="text-[11px] text-gray-500 font-mono">
                                                                    {partner.vehicleType} ({partner.vehicleNumber}) · {partner.phone}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="text-right">
                                                            <span
                                                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                                    isOnline
                                                                        ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                                                        : "bg-red-500/10 text-red-500 dark:text-red-400 border border-red-500/20"
                                                                }`}
                                                            >
                                                                ● {isOnline ? "ONLINE" : "OFFLINE (Unavailable)"}
                                                            </span>
                                                            <p className="text-[10px] text-gray-400 mt-0.5">
                                                                Load: {partner.activeWorkload || 0}
                                                            </p>
                                                        </div>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Estimated Delivery Date (Optional)
                                </label>
                                <input
                                    type="date"
                                    value={estDate}
                                    onChange={(e) => setEstDate(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Dispatch Notes for Driver (Optional)
                                </label>
                                <textarea
                                    value={assignNotes}
                                    onChange={(e) => setAssignNotes(e.target.value)}
                                    placeholder="Fragile items inside, prioritize morning delivery..."
                                    rows={2}
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setAssignModalOrder(null)}
                                    className="py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-bold hover:bg-gray-100 dark:hover:bg-gray-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={assigning || !selectedPartnerId}
                                    className="py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 font-black text-xs uppercase tracking-wider shadow-md disabled:opacity-50 hover:scale-[1.01]"
                                >
                                    {assigning ? "Assigning..." : "Confirm Driver Assignment"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
};

export default AdminOrders;
