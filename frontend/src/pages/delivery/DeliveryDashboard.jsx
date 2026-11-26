import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../../services/api";
import { showSuccess, showError } from "../../utils/toast";
import DeliveryLayout from "../../components/DeliveryLayout";
import {
    FaBox,
    FaTruck,
    FaShippingFast,
    FaCheckCircle,
    FaTimesCircle,
    FaClock,
    FaMapMarkerAlt,
    FaArrowRight,
    FaPhone,
    FaMoneyBillWave,
} from "react-icons/fa";

const DeliveryDashboard = () => {
    const [stats, setStats] = useState({});
    const [activeOrders, setActiveOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    const fetchDashboardData = async () => {
        try {
            const [statsRes, ordersRes] = await Promise.all([
                API.get("/delivery/stats"),
                API.get("/delivery/orders?tab=out_for_delivery"),
            ]);
            setStats(statsRes.data || {});
            setActiveOrders(ordersRes.data || []);
        } catch {
            showError("Failed to fetch dashboard metrics");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const kpis = [
        {
            label: "Today's Deliveries",
            value: stats.todayAssigned || 0,
            icon: FaClock,
            color: "bg-blue-500/15 text-blue-500 border border-blue-500/30",
        },
        {
            label: "Pending Acceptance",
            value: stats.pendingOrders || 0,
            icon: FaBox,
            color: "bg-amber-500/15 text-amber-500 border border-amber-500/30",
        },
        {
            label: "Picked Up / In Hub",
            value: stats.pickedUpOrders || 0,
            icon: FaTruck,
            color: "bg-indigo-500/15 text-indigo-500 border border-indigo-500/30",
        },
        {
            label: "Out for Delivery",
            value: stats.outForDeliveryOrders || 0,
            icon: FaShippingFast,
            color: "bg-purple-500/15 text-purple-500 border border-purple-500/30",
        },
        {
            label: "Delivered Today",
            value: stats.deliveredToday || 0,
            icon: FaCheckCircle,
            color: "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30",
        },
        {
            label: "Total Completed",
            value: stats.totalDelivered || 0,
            icon: FaCheckCircle,
            color: "bg-teal-500/15 text-teal-500 border border-teal-500/30",
        },
    ];

    return (
        <DeliveryLayout
            title="Logistics Operations"
            subtitle="Real-time dispatch overview, doorstep fulfillment, and task manager"
        >
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 mb-7">
                {kpis.map(({ label, value, icon: Icon, color }) => (
                    <div
                        key={label}
                        className="qk-card p-4 flex flex-col justify-between border-gray-200 dark:border-gray-800 shadow-md"
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider line-clamp-1">
                                {label}
                            </span>
                            <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center shrink-0`}>
                                <Icon size={14} />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-gray-900 dark:text-white gold-gradient-text">{value}</p>
                    </div>
                ))}
            </div>

            {/* In-Flight Active Deliveries Banner */}
            {activeOrders.length > 0 && (
                <div className="mb-7 p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-yellow-400/10 to-amber-600/15 border border-amber-500/30 shadow-lg">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
                            <h2 className="text-base sm:text-lg font-black text-gray-900 dark:text-white">
                                Active In-Transit Delivery ({activeOrders.length})
                            </h2>
                        </div>
                        <Link
                            to="/delivery/orders?tab=out_for_delivery"
                            className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                        >
                            View All Active <FaArrowRight size={10} />
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {activeOrders.slice(0, 2).map((order) => {
                            const isCod = order.paymentMethod === "Cash on Delivery" || order.paymentMethod === "COD";
                            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                `${order.shippingAddress?.address || ""}, ${order.shippingAddress?.city || ""} ${order.shippingAddress?.postalCode || ""}`
                            )}`;

                            return (
                                <div
                                    key={order._id}
                                    className="p-4 rounded-xl bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-800 shadow-sm"
                                >
                                    <div className="flex items-start justify-between gap-2 mb-2">
                                        <div>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 bg-purple-100 dark:bg-purple-950/50 px-2 py-0.5 rounded-md">
                                                {order.deliveryStatus?.replace("_", " ")}
                                            </span>
                                            <p className="font-mono text-xs font-bold text-gray-900 dark:text-white mt-1">
                                                Order #{order._id.slice(-6)}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="font-black text-sm text-gray-900 dark:text-white">
                                                ₹{order.totalPrice}
                                            </p>
                                            <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold block">
                                                {isCod ? "Cash on Delivery" : "Prepaid"}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="text-xs text-gray-600 dark:text-gray-300 space-y-1 mb-3">
                                        <p className="font-semibold text-gray-900 dark:text-white">
                                            {order.user?.name || "Customer"}
                                        </p>
                                        <p className="text-gray-500 dark:text-gray-400 truncate">
                                            📍 {order.shippingAddress?.address}, {order.shippingAddress?.city}
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                                        <a
                                            href={mapsUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold transition-colors"
                                        >
                                            <FaMapMarkerAlt size={12} className="text-red-500" />
                                            <span>Open Maps</span>
                                        </a>
                                        <button
                                            onClick={() => navigate(`/delivery/orders/${order._id}`)}
                                            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 text-xs font-black shadow-sm hover:scale-[1.02] transition-transform"
                                        >
                                            <span>Doorstep Actions</span>
                                            <FaArrowRight size={10} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Quick Links and Management Hub */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div
                    onClick={() => navigate("/delivery/orders?tab=new")}
                    className="qk-card p-5 cursor-pointer hover:border-amber-500/50 transition-all border-gray-200 dark:border-gray-800 group"
                >
                    <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                            <FaBox size={18} />
                        </div>
                        <FaArrowRight className="text-gray-400 group-hover:text-amber-500 transition-colors" size={14} />
                    </div>
                    <h3 className="font-extrabold text-sm text-gray-900 dark:text-white">New Assignments</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Review newly assigned shipments and accept orders to begin pickup.
                    </p>
                </div>

                <div
                    onClick={() => navigate("/delivery/orders")}
                    className="qk-card p-5 cursor-pointer hover:border-amber-500/50 transition-all border-gray-200 dark:border-gray-800 group"
                >
                    <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
                            <FaTruck size={18} />
                        </div>
                        <FaArrowRight className="text-gray-400 group-hover:text-blue-500 transition-colors" size={14} />
                    </div>
                    <h3 className="font-extrabold text-sm text-gray-900 dark:text-white">Active Runs</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Confirm hub pickups, start route transit, and verify customer delivery OTPs.
                    </p>
                </div>

                <div
                    onClick={() => navigate("/delivery/profile")}
                    className="qk-card p-5 cursor-pointer hover:border-amber-500/50 transition-all border-gray-200 dark:border-gray-800 group"
                >
                    <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                            <FaCheckCircle size={18} />
                        </div>
                        <FaArrowRight className="text-gray-400 group-hover:text-emerald-500 transition-colors" size={14} />
                    </div>
                    <h3 className="font-extrabold text-sm text-gray-900 dark:text-white">Agent Rating & Stats</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Check your 5-star rating, total successful deliveries, and vehicle credentials.
                    </p>
                </div>
            </div>
        </DeliveryLayout>
    );
};

export default DeliveryDashboard;
