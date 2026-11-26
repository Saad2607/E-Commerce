import { useEffect, useState } from "react";
import API from "../../services/api";
import { showSuccess, showError } from "../../utils/toast";
import DeliveryLayout from "../../components/DeliveryLayout";
import {
    FaUser,
    FaEnvelope,
    FaPhone,
    FaMotorcycle,
    FaMapMarkerAlt,
    FaStar,
    FaCheckCircle,
    FaShieldAlt,
    FaIdCard,
} from "react-icons/fa";

const DeliveryProfile = () => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        phone: "",
        address: "",
        city: "",
        state: "",
        pincode: "",
        vehicleType: "Bike",
        vehicleNumber: "",
    });

    const fetchProfile = async () => {
        try {
            const { data } = await API.get("/delivery/profile");
            setProfile(data);
            setForm({
                phone: data.phone || "",
                address: data.address || "",
                city: data.city || "",
                state: data.state || "",
                pincode: data.pincode || "",
                vehicleType: data.vehicleType || "Bike",
                vehicleNumber: data.vehicleNumber || "",
            });
        } catch {
            showError("Failed to fetch agent profile");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProfile();
    }, []);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const { data } = await API.put("/delivery/profile", form);
            showSuccess(data.msg || "Profile updated successfully!");
            fetchProfile();
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to update profile.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <DeliveryLayout title="Partner Profile">
                <div className="qk-card p-12 text-center text-gray-500 animate-pulse">
                    Loading agent credentials...
                </div>
            </DeliveryLayout>
        );
    }

    const total = profile?.totalDeliveries || 0;
    const completed = profile?.completedDeliveries || 0;
    const failed = profile?.failedDeliveries || 0;
    const successRate = total > 0 ? Math.round((completed / total) * 100) : 100;

    return (
        <DeliveryLayout
            title="Agent Profile & Fleet Credentials"
            subtitle="View lifetime delivery performance, earnings, and vehicle registration"
        >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Col: Badges & Metrics */}
                <div className="space-y-6">
                    {/* Partner ID Card */}
                    <div className="qk-card p-6 border-gray-200 dark:border-gray-800 text-center relative overflow-hidden shadow-xl">
                        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-yellow-400" />
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center text-gray-950 font-black text-3xl mx-auto mb-3 shadow-gold-sm">
                            {profile?.fullName?.charAt(0)?.toUpperCase()}
                        </div>
                        <h2 className="text-xl font-black text-gray-900 dark:text-white">
                            {profile?.fullName}
                        </h2>
                        <p className="text-xs text-amber-600 dark:text-amber-400 font-mono mt-0.5">
                            {profile?.email}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                            <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                    profile?.accountStatus === "active"
                                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-400/30"
                                        : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-400/30"
                                }`}
                            >
                                {profile?.accountStatus}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-400/30 flex items-center gap-1">
                                <FaShieldAlt size={10} /> Verified Fleet
                            </span>
                        </div>
                    </div>

                    {/* Performance Rating Stats */}
                    <div className="qk-card p-6 border-gray-200 dark:border-gray-800 shadow-md space-y-4">
                        <h3 className="font-extrabold text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Lifetime Performance
                        </h3>

                        {/* Fleet Operational Standing */}
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Fleet Standing</span>
                            <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                                Top Tier (Active)
                            </span>
                        </div>

                        {/* Driver Earnings & Compensation */}
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Payout Rate / Delivery</span>
                            <span className="text-xs font-black text-amber-600 dark:text-amber-400 font-mono">
                                ₹50.00
                            </span>
                        </div>

                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Total Lifetime Earnings</span>
                            <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">
                                ₹{Math.max(
                                    profile?.totalEarnings || 0,
                                    (profile?.completedDeliveries || 0) * 50
                                ).toLocaleString("en-IN")}
                            </span>
                        </div>

                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Successful Deliveries</span>
                            <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 font-mono">
                                {completed}
                            </span>
                        </div>

                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Failed Attempts</span>
                            <span className="text-sm font-black text-red-500 font-mono">{failed}</span>
                        </div>

                        <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-600 dark:text-gray-400 font-medium">Delivery Success Rate</span>
                            <span className="text-sm font-black text-gray-900 dark:text-white font-mono">
                                {successRate}%
                            </span>
                        </div>
                    </div>
                </div>

                {/* Right 2 Cols: Edit Permitted Profile Info */}
                <div className="lg:col-span-2">
                    <div className="qk-card p-6 sm:p-8 border-gray-200 dark:border-gray-800 shadow-md">
                        <h3 className="font-black text-base text-gray-900 dark:text-white mb-4 pb-2 border-b border-gray-100 dark:border-gray-800">
                            Update Operational Credentials
                        </h3>

                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                        Primary Phone Number
                                    </label>
                                    <div className="relative">
                                        <FaPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                                        <input
                                            type="tel"
                                            name="phone"
                                            value={form.phone}
                                            onChange={handleChange}
                                            required
                                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                        Vehicle Type
                                    </label>
                                    <select
                                        name="vehicleType"
                                        value={form.vehicleType}
                                        onChange={handleChange}
                                        className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    >
                                        <option value="Bike">Motorcycle / Bike</option>
                                        <option value="Scooter">Scooter / Moped</option>
                                        <option value="Electric Vehicle">Electric Vehicle (EV)</option>
                                        <option value="Van">Delivery Van</option>
                                        <option value="Bicycle">Bicycle</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                        Vehicle Number
                                    </label>
                                    <div className="relative">
                                        <FaMotorcycle className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                                        <input
                                            type="text"
                                            name="vehicleNumber"
                                            value={form.vehicleNumber}
                                            onChange={handleChange}
                                            required
                                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                        Govt Reference / License (Read-only)
                                    </label>
                                    <div className="relative">
                                        <FaIdCard className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                                        <input
                                            type="text"
                                            value={profile?.governmentId || "Verified on Record"}
                                            disabled
                                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-100 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 text-sm text-gray-500 cursor-not-allowed"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Base Street Address
                                </label>
                                <input
                                    type="text"
                                    name="address"
                                    value={form.address}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                        City
                                    </label>
                                    <input
                                        type="text"
                                        name="city"
                                        value={form.city}
                                        onChange={handleChange}
                                        required
                                        className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                        State
                                    </label>
                                    <input
                                        type="text"
                                        name="state"
                                        value={form.state}
                                        onChange={handleChange}
                                        required
                                        className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                        Pincode
                                    </label>
                                    <input
                                        type="text"
                                        name="pincode"
                                        value={form.pincode}
                                        onChange={handleChange}
                                        required
                                        className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    />
                                </div>
                            </div>

                            <div className="pt-3">
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 font-black text-xs uppercase tracking-wider shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
                                >
                                    {saving ? "Saving Changes..." : "Save Profile Details"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </DeliveryLayout>
    );
};

export default DeliveryProfile;
