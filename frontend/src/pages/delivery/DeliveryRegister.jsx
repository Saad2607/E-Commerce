import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../../services/api";
import { showSuccess, showError } from "../../utils/toast";
import {
    FaShippingFast,
    FaUser,
    FaEnvelope,
    FaPhone,
    FaLock,
    FaMapMarkerAlt,
    FaMotorcycle,
    FaIdCard,
} from "react-icons/fa";

const DeliveryRegister = () => {
    const [form, setForm] = useState({
        fullName: "",
        email: "",
        phone: "",
        password: "",
        confirmPassword: "",
        address: "",
        city: "",
        state: "",
        pincode: "",
        vehicleType: "Bike",
        vehicleNumber: "",
        governmentId: "",
    });
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (form.password !== form.confirmPassword) {
            showError("Passwords do not match.");
            return;
        }

        if (form.password.length < 6) {
            showError("Password must be at least 6 characters.");
            return;
        }

        setLoading(true);
        try {
            const { data } = await API.post("/delivery/register", form);
            showSuccess(data.msg || "Registration submitted! Verify your email.");
            navigate(`/verify-email?email=${encodeURIComponent(form.email)}`);
        } catch (err) {
            showError(err.response?.data?.msg || "Registration failed. Please check inputs.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0b0f17] py-10 px-4 flex items-center justify-center transition-colors duration-300">
            <div className="w-full max-w-2xl qk-card p-6 sm:p-10 border-gray-200 dark:border-gray-800 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600" />

                <div className="text-center mb-8">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-gray-950 mx-auto mb-3 shadow-gold-sm">
                        <FaShippingFast size={26} />
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
                        Become a QuickKart Delivery Partner
                    </h1>
                    <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium mt-1">
                        Deliver packages, earn competitive pay, and choose your working hours
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Section 1: Personal Details */}
                    <div>
                        <p className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-3 border-b border-gray-100 dark:border-gray-800 pb-1">
                            1. Personal & Contact Details
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Full Name *
                                </label>
                                <div className="relative">
                                    <FaUser className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                                    <input
                                        type="text"
                                        name="fullName"
                                        value={form.fullName}
                                        onChange={handleChange}
                                        placeholder="Rahul Sharma"
                                        required
                                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Email Address *
                                </label>
                                <div className="relative">
                                    <FaEnvelope className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                                    <input
                                        type="email"
                                        name="email"
                                        value={form.email}
                                        onChange={handleChange}
                                        placeholder="rahul@example.com"
                                        required
                                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Phone Number *
                                </label>
                                <div className="relative">
                                    <FaPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                                    <input
                                        type="tel"
                                        name="phone"
                                        value={form.phone}
                                        onChange={handleChange}
                                        placeholder="9876543210"
                                        required
                                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Govt ID / Aadhaar / DL Number (Optional)
                                </label>
                                <div className="relative">
                                    <FaIdCard className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                                    <input
                                        type="text"
                                        name="governmentId"
                                        value={form.governmentId}
                                        onChange={handleChange}
                                        placeholder="DL-XXXXXXXXXXXX"
                                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Address */}
                    <div>
                        <p className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-3 border-b border-gray-100 dark:border-gray-800 pb-1">
                            2. Operating Base & Address
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-3">
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Street Address *
                                </label>
                                <input
                                    type="text"
                                    name="address"
                                    value={form.address}
                                    onChange={handleChange}
                                    placeholder="House No, Street, Landmark"
                                    required
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    City *
                                </label>
                                <input
                                    type="text"
                                    name="city"
                                    value={form.city}
                                    onChange={handleChange}
                                    placeholder="Mumbai"
                                    required
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    State *
                                </label>
                                <input
                                    type="text"
                                    name="state"
                                    value={form.state}
                                    onChange={handleChange}
                                    placeholder="Maharashtra"
                                    required
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Pincode *
                                </label>
                                <input
                                    type="text"
                                    name="pincode"
                                    value={form.pincode}
                                    onChange={handleChange}
                                    placeholder="400001"
                                    required
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Section 3: Vehicle Info */}
                    <div>
                        <p className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-3 border-b border-gray-100 dark:border-gray-800 pb-1">
                            3. Delivery Vehicle Information
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Vehicle Type *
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
                                    Vehicle Registration Number *
                                </label>
                                <div className="relative">
                                    <FaMotorcycle className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
                                    <input
                                        type="text"
                                        name="vehicleNumber"
                                        value={form.vehicleNumber}
                                        onChange={handleChange}
                                        placeholder="MH 02 AB 1234"
                                        required
                                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Section 4: Security */}
                    <div>
                        <p className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-3 border-b border-gray-100 dark:border-gray-800 pb-1">
                            4. Account Password
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Password (min 6 characters) *
                                </label>
                                <input
                                    type="password"
                                    name="password"
                                    value={form.password}
                                    onChange={handleChange}
                                    placeholder="••••••••"
                                    required
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                    Confirm Password *
                                </label>
                                <input
                                    type="password"
                                    name="confirmPassword"
                                    value={form.confirmPassword}
                                    onChange={handleChange}
                                    placeholder="••••••••"
                                    required
                                    className="w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-gray-600 dark:text-gray-300">
                        ℹ️ <strong>Note:</strong> Upon registration, you will verify your email with a 6-digit OTP. Your account will then enter <strong>Pending Approval</strong> until verified by our logistics team.
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 font-black text-sm uppercase tracking-wider shadow-md shadow-amber-500/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
                    >
                        {loading ? "Registering Partner..." : "Submit Partner Application"}
                    </button>
                </form>

                <p className="mt-6 text-center text-xs text-gray-500 dark:text-gray-400">
                    Already registered as a partner?{" "}
                    <Link to="/delivery/login" className="font-bold text-amber-600 dark:text-amber-400 hover:underline">
                        Sign In Here
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default DeliveryRegister;
