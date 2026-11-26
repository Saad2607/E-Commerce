import { useEffect, useState, useMemo } from "react";
import API from "../services/api";
import { showSuccess, showError } from "../utils/toast";
import AdminLayout from "../components/AdminLayout";
import {
    FaTruck,
    FaUserCheck,
    FaClock,
    FaSearch,
    FaCheck,
    FaBan,
    FaEye,
    FaPhone,
    FaMapMarkerAlt,
    FaMotorcycle,
    FaStar,
    FaExclamationCircle,
} from "react-icons/fa";

const AdminDeliveryPartners = () => {
    const [partners, setPartners] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("all");

    // Modal state for viewing partner details & history
    const [selectedPartner, setSelectedPartner] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [partnerDetails, setPartnerDetails] = useState(null);

    const [actionLoadingId, setActionLoadingId] = useState(null);

    const fetchPartners = async () => {
        try {
            const { data } = await API.get("/admin/delivery-partners");
            setPartners(data || []);
        } catch {
            showError("Failed to fetch delivery fleet registry");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPartners();
    }, []);

    const handleUpdateStatus = async (partnerId, accountStatus) => {
        setActionLoadingId(partnerId);
        try {
            const { data } = await API.patch(`/admin/delivery-partners/${partnerId}/status`, {
                accountStatus,
            });
            showSuccess(data.msg || `Partner status set to ${accountStatus}`);
            fetchPartners();
            if (selectedPartner?._id === partnerId) {
                fetchPartnerDetails(partnerId);
            }
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to update partner status");
        } finally {
            setActionLoadingId(null);
        }
    };

    const fetchPartnerDetails = async (partnerId) => {
        setDetailsLoading(true);
        try {
            const { data } = await API.get(`/admin/delivery-partners/${partnerId}`);
            setPartnerDetails(data);
        } catch {
            showError("Could not retrieve partner run history");
        } finally {
            setDetailsLoading(false);
        }
    };

    const handleOpenDetails = (partner) => {
        setSelectedPartner(partner);
        fetchPartnerDetails(partner._id);
    };

    const filtered = useMemo(() => {
        return partners.filter((p) => {
            if (filter !== "all" && p.accountStatus !== filter) return false;
            if (search.trim()) {
                const term = search.toLowerCase();
                const matchName = p.fullName?.toLowerCase().includes(term);
                const matchEmail = p.email?.toLowerCase().includes(term);
                const matchPhone = p.phone?.toLowerCase().includes(term);
                const matchCity = p.city?.toLowerCase().includes(term);
                const matchVehicle = p.vehicleNumber?.toLowerCase().includes(term);
                if (!matchName && !matchEmail && !matchPhone && !matchCity && !matchVehicle) return false;
            }
            return true;
        });
    }, [partners, filter, search]);

    const stats = {
        total: partners.length,
        active: partners.filter((p) => p.accountStatus === "active").length,
        online: partners.filter((p) => p.availabilityStatus === "online" || p.availabilityStatus === "on_delivery").length,
        pending: partners.filter((p) => p.accountStatus === "pending").length,
        totalCompleted: partners.reduce((sum, p) => sum + (p.completedDeliveries || 0), 0),
    };

    return (
        <AdminLayout
            title="Delivery Fleet Operations"
            subtitle="Manage delivery partners, approve driver applications, and monitor delivery performance"
        >
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-7">
                {[
                    { label: "Fleet Roster", value: stats.total, icon: FaTruck, color: "bg-blue-500/15 text-blue-500 border-blue-500/30" },
                    { label: "Active Drivers", value: stats.active, icon: FaUserCheck, color: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30" },
                    { label: "Online Now", value: stats.online, icon: FaClock, color: "bg-purple-500/15 text-purple-500 border-purple-500/30" },
                    { label: "Pending Approval", value: stats.pending, icon: FaExclamationCircle, color: "bg-amber-500/15 text-amber-500 border-amber-500/30" },
                    { label: "Total Delivered", value: stats.totalCompleted, icon: FaCheck, color: "bg-teal-500/15 text-teal-500 border-teal-500/30" },
                ].map(({ label, value, icon: Icon, color }) => (
                    <div key={label} className={`qk-card p-4 flex flex-col justify-between border ${color} shadow-sm`}>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                {label}
                            </span>
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center">
                                <Icon size={14} />
                            </div>
                        </div>
                        <p className="text-2xl font-black text-gray-900 dark:text-white gold-gradient-text">{value}</p>
                    </div>
                ))}
            </div>

            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6">
                <div className="relative flex-1 max-w-md">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by driver name, phone, city, vehicle plate..."
                        className="w-full pl-10 pr-4 py-2 rounded-xl bg-white dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                    {[
                        { key: "all", label: `All (${partners.length})` },
                        { key: "pending", label: `Pending (${stats.pending})` },
                        { key: "active", label: "Active" },
                        { key: "suspended", label: "Suspended" },
                    ].map(({ key, label }) => (
                        <button
                            key={key}
                            onClick={() => setFilter(key)}
                            className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                                filter === key
                                    ? "bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 shadow-md shadow-amber-500/20"
                                    : "bg-white dark:bg-[#111827] text-gray-700 dark:text-gray-400 border border-gray-200 dark:border-gray-800"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="qk-card p-12 text-center text-gray-500 animate-pulse">
                    Loading delivery partner registry...
                </div>
            ) : filtered.length === 0 ? (
                <div className="qk-card p-16 text-center border-gray-200 dark:border-gray-800">
                    <p className="text-4xl mb-3">🚚</p>
                    <p className="text-gray-900 dark:text-white font-bold">No delivery partners matching this filter.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.map((partner) => {
                        const isPending = partner.accountStatus === "pending";
                        const isActive = partner.accountStatus === "active";
                        const isSuspended = partner.accountStatus === "suspended";

                        return (
                            <div
                                key={partner._id}
                                className="qk-card p-5 border-gray-200 dark:border-gray-800 shadow-md flex flex-col justify-between"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-2 mb-3">
                                        <div>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                                    isActive
                                                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-400/30"
                                                        : isPending
                                                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-400/30 animate-pulse"
                                                          : "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 border border-red-400/30"
                                                }`}
                                            >
                                                {partner.accountStatus}
                                            </span>
                                            <h3 className="font-extrabold text-base text-gray-900 dark:text-white mt-1">
                                                {partner.fullName}
                                            </h3>
                                        </div>

                                        <div className="text-right">
                                            <span
                                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                    partner.availabilityStatus === "online"
                                                        ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                                        : partner.availabilityStatus === "on_delivery"
                                                          ? "bg-purple-500/20 text-purple-600 dark:text-purple-400 font-extrabold"
                                                          : "bg-gray-200 dark:bg-gray-800 text-gray-500"
                                                }`}
                                            >
                                                ● {partner.availabilityStatus}
                                            </span>
                                            <p className="text-[11px] text-gray-500 font-mono mt-0.5">
                                                Active Load: {partner.activeWorkload || 0}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300 mb-4">
                                        <p className="flex items-center gap-1.5">
                                            <FaPhone className="text-gray-400" size={11} />
                                            <span>{partner.phone}</span>
                                        </p>
                                        <p className="flex items-center gap-1.5">
                                            <FaMapMarkerAlt className="text-gray-400" size={11} />
                                            <span>{partner.city}, {partner.state} - {partner.pincode}</span>
                                        </p>
                                        <p className="flex items-center gap-1.5">
                                            <FaMotorcycle className="text-gray-400" size={11} />
                                            <span className="font-mono">{partner.vehicleType} · {partner.vehicleNumber}</span>
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-100 dark:border-gray-800/80 text-center mb-4 text-xs">
                                        <div>
                                            <p className="text-[10px] text-gray-400 uppercase font-semibold">Done</p>
                                            <p className="font-black text-gray-900 dark:text-white font-mono mt-0.5">
                                                {partner.completedDeliveries || 0}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-400 uppercase font-semibold">Failed</p>
                                            <p className="font-black text-red-500 font-mono mt-0.5">
                                                {partner.failedDeliveries || 0}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-gray-400 uppercase font-semibold">Rating</p>
                                            <p className="font-black text-amber-500 font-mono mt-0.5 flex items-center justify-center gap-0.5">
                                                <FaStar size={10} /> {(partner.rating || 5.0).toFixed(1)}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2">
                                    <button
                                        onClick={() => handleOpenDetails(partner)}
                                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold transition-colors"
                                    >
                                        <FaEye size={12} />
                                        <span>Details</span>
                                    </button>

                                    <div className="flex items-center gap-1.5">
                                        {isPending && (
                                            <button
                                                disabled={actionLoadingId === partner._id}
                                                onClick={() => handleUpdateStatus(partner._id, "active")}
                                                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-sm transition-colors"
                                            >
                                                Approve ✅
                                            </button>
                                        )}

                                        {isActive && (
                                            <button
                                                disabled={actionLoadingId === partner._id}
                                                onClick={() => handleUpdateStatus(partner._id, "suspended")}
                                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-400 text-xs font-bold transition-colors"
                                            >
                                                Suspend
                                            </button>
                                        )}

                                        {isSuspended && (
                                            <button
                                                disabled={actionLoadingId === partner._id}
                                                onClick={() => handleUpdateStatus(partner._id, "active")}
                                                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 text-xs font-bold transition-colors"
                                            >
                                                Re-activate
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Partner Details & Run History Modal */}
            {selectedPartner && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-2xl qk-card p-6 border-amber-500/30 shadow-2xl relative overflow-hidden max-h-[90vh] flex flex-col animate-scale-in">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                            <div>
                                <h3 className="font-black text-lg text-gray-900 dark:text-white">
                                    {selectedPartner.fullName}
                                </h3>
                                <p className="text-xs text-amber-600 dark:text-amber-400 font-mono">
                                    {selectedPartner.email} · {selectedPartner.phone}
                                </p>
                            </div>
                            <button
                                onClick={() => setSelectedPartner(null)}
                                className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 hover:text-gray-900 dark:hover:text-white text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto py-4 space-y-4 text-xs">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#111827]">
                                    <p className="text-gray-400 text-[10px]">VEHICLE</p>
                                    <p className="font-bold text-gray-900 dark:text-white mt-0.5">{selectedPartner.vehicleType}</p>
                                    <p className="font-mono text-[10px] text-gray-500">{selectedPartner.vehicleNumber}</p>
                                </div>
                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#111827]">
                                    <p className="text-gray-400 text-[10px]">LOCATION</p>
                                    <p className="font-bold text-gray-900 dark:text-white mt-0.5">{selectedPartner.city}</p>
                                    <p className="text-[10px] text-gray-500">{selectedPartner.pincode}</p>
                                </div>
                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#111827]">
                                    <p className="text-gray-400 text-[10px]">ACTIVE RUNS</p>
                                    <p className="font-black text-purple-600 dark:text-purple-400 font-mono mt-0.5">
                                        {partnerDetails?.activeWorkload || 0}
                                    </p>
                                </div>
                                <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#111827]">
                                    <p className="text-gray-400 text-[10px]">RATING</p>
                                    <p className="font-black text-amber-500 mt-0.5">★ {(selectedPartner.rating || 5.0).toFixed(1)}</p>
                                </div>
                            </div>

                            <div>
                                <h4 className="font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-300 text-[11px] mb-2">
                                    Recent Assigned Orders ({partnerDetails?.assignedOrders?.length || 0})
                                </h4>

                                {detailsLoading ? (
                                    <p className="text-center py-6 text-gray-400">Loading order history...</p>
                                ) : (partnerDetails?.assignedOrders || []).length === 0 ? (
                                    <p className="text-center py-6 text-gray-400">No orders assigned to this partner yet.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {partnerDetails.assignedOrders.map((o) => (
                                            <div
                                                key={o._id}
                                                className="p-3 rounded-xl bg-gray-50 dark:bg-[#111827] flex items-center justify-between gap-3 border border-gray-100 dark:border-gray-800"
                                            >
                                                <div>
                                                    <span className="font-mono font-bold text-gray-900 dark:text-white">
                                                        #{o._id.slice(-6)}
                                                    </span>
                                                    <p className="text-gray-500 text-[11px] mt-0.5">
                                                        {o.shippingAddress?.city} · ₹{o.totalPrice} ({o.paymentMethod})
                                                    </p>
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 capitalize">
                                                    {o.deliveryStatus?.replace("_", " ")}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
};

export default AdminDeliveryPartners;
