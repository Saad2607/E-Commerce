import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { loginSuccess } from "../../features/authSlice";
import API from "../../services/api";
import { showSuccess, showError } from "../../utils/toast";
import { FaShippingFast, FaLock, FaEnvelope, FaExclamationCircle } from "react-icons/fa";

const DeliveryLogin = () => {
    const { user } = useSelector((state) => state.auth);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [approvalNotice, setApprovalNotice] = useState("");

    const navigate = useNavigate();
    const dispatch = useDispatch();

    useEffect(() => {
        if (user) {
            if (user.role === "delivery_partner") {
                navigate("/delivery/dashboard", { replace: true });
            } else {
                navigate("/", { replace: true });
            }
        }
    }, [user, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setApprovalNotice("");

        if (!email || !password) {
            showError("Please enter email and password.");
            return;
        }

        setLoading(true);
        try {
            const { data } = await API.post("/delivery/login", { email, password });
            dispatch(loginSuccess(data));
            showSuccess(`Welcome back, ${data.name || "Agent"}!`);
            navigate("/delivery/dashboard");
        } catch (err) {
            const data = err.response?.data;
            if (data?.isPendingApproval) {
                setApprovalNotice(data.msg);
            } else if (data?.requiresVerification) {
                showError("Email verification required.");
                navigate(`/verify-email?email=${encodeURIComponent(data.email || email)}`);
            } else {
                showError(data?.msg || "Login failed. Check your credentials.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0b0f17] flex items-center justify-center p-4 transition-colors duration-300">
            <div className="w-full max-w-md qk-card p-6 sm:p-8 border-gray-200 dark:border-gray-800 shadow-2xl relative overflow-hidden">
                {/* Gold Top Accent */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600" />

                {/* Logo & Header */}
                <div className="text-center mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-gray-950 mx-auto mb-3 shadow-gold-sm">
                        <FaShippingFast size={26} />
                    </div>
                    <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                        Quick<span className="text-amber-500">Kart</span> Fleet
                    </h1>
                    <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wider mt-1">
                        Delivery Partner Portal
                    </p>
                </div>

                {approvalNotice && (
                    <div className="mb-5 p-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-3">
                        <FaExclamationCircle className="shrink-0 mt-0.5 text-amber-500" size={16} />
                        <div>
                            <p className="font-bold">Application Under Review</p>
                            <p className="mt-0.5 text-amber-700 dark:text-amber-300/90 leading-relaxed">
                                {approvalNotice}
                            </p>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                            Partner Email
                        </label>
                        <div className="relative">
                            <FaEnvelope className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="agent@quickkart.com"
                                required
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                            Password
                        </label>
                        <div className="relative">
                            <FaLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                required
                                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 font-black text-sm uppercase tracking-wider shadow-md shadow-amber-500/20 hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50"
                    >
                        {loading ? "Verifying..." : "Sign In to Dispatch"}
                    </button>
                </form>

                <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-800/80 text-center text-xs space-y-2">
                    <p className="text-gray-500 dark:text-gray-400">
                        Want to drive with QuickKart?{" "}
                        <Link
                            to="/delivery/register"
                            className="font-bold text-amber-600 dark:text-amber-400 hover:underline"
                        >
                            Register as Partner
                        </Link>
                    </p>
                    <p className="text-gray-400">
                        Are you a customer?{" "}
                        <Link to="/login" className="hover:text-gray-600 dark:hover:text-gray-200 underline">
                            Customer Login
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default DeliveryLogin;
