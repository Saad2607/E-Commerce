import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { logout } from "../features/authSlice";
import API from "../services/api";
import { showSuccess, showError } from "../utils/toast";
import {
    FaTruck,
    FaBox,
    FaUserCircle,
    FaBell,
    FaSignOutAlt,
    FaPowerOff,
    FaSun,
    FaMoon,
    FaCheck,
    FaShippingFast,
    FaCheckCircle,
} from "react-icons/fa";

const DeliveryLayout = ({ title, subtitle, children }) => {
    const { user } = useSelector((state) => state.auth);
    const location = useLocation();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const [partner, setPartner] = useState(null);
    const [availability, setAvailability] = useState("offline");
    const [toggling, setToggling] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [showNotifs, setShowNotifs] = useState(false);

    const [dark, setDark] = useState(() => {
        const saved = localStorage.getItem("qk_theme");
        return saved !== null ? saved === "dark" : true;
    });

    const toggleTheme = () => {
        const next = !dark;
        setDark(next);
        document.documentElement.classList.toggle("dark", next);
        document.documentElement.style.colorScheme = next ? "dark" : "light";
        localStorage.setItem("qk_theme", next ? "dark" : "light");
    };

    const fetchPartnerProfile = async () => {
        try {
            const { data } = await API.get("/delivery/profile", { silent: true });
            setPartner(data);
            setAvailability(data?.availabilityStatus || "offline");
        } catch {
            // Profile fallback
        }
    };

    const fetchNotifications = async () => {
        try {
            const { data } = await API.get("/delivery/notifications", { silent: true });
            setNotifications(data || []);
        } catch {
            // Notifications fallback
        }
    };

    useEffect(() => {
        fetchPartnerProfile();
        fetchNotifications();
        const interval = setInterval(() => {
            fetchNotifications();
        }, 45000);
        return () => clearInterval(interval);
    }, []);

    const handleToggleAvailability = async () => {
        const nextStatus = availability === "online" ? "offline" : "online";
        setToggling(true);
        try {
            const { data } = await API.patch("/delivery/status", {
                availabilityStatus: nextStatus,
            });
            setAvailability(data.availabilityStatus);
            showSuccess(data.msg || `Status: ${nextStatus.toUpperCase()}`);
        } catch (err) {
            showError(err.response?.data?.msg || "Could not update availability status");
        } finally {
            setToggling(false);
        }
    };

    const handleLogout = () => {
        dispatch(logout());
        navigate("/delivery/login");
    };

    const unreadCount = notifications.filter((n) => !n.read).length;

    const navItems = [
        { to: "/delivery/dashboard", label: "Dashboard", icon: FaTruck },
        { to: "/delivery/orders", label: "My Deliveries", icon: FaBox },
        { to: "/delivery/profile", label: "Agent Profile", icon: FaUserCircle },
    ];

    return (
        <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-[#0b0f17] dark:text-gray-100 flex flex-col transition-colors duration-300">
            {/* Header */}
            <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0b0f17]/95 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 shadow-sm">
                <div className="h-[2px] bg-gradient-to-r from-amber-600 via-amber-400 to-amber-600 shadow-[0_0_10px_rgba(245,158,11,0.5)]" />
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
                    {/* Brand */}
                    <div className="flex items-center gap-3">
                        <Link to="/delivery/dashboard" className="flex items-center gap-2">
                            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-400 flex items-center justify-center text-gray-950 font-black text-lg shadow-gold-sm">
                                <FaShippingFast size={18} />
                            </span>
                            <div>
                                <span className="font-black text-lg text-gray-900 dark:text-white tracking-tight">
                                    Quick<span className="text-amber-500">Kart</span>
                                </span>
                                <span className="ml-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest block -mt-1">
                                    Delivery Hub
                                </span>
                            </div>
                        </Link>
                    </div>

                    {/* Actions & Status Pill */}
                    <div className="flex items-center gap-2 sm:gap-3">
                        {/* Online / Offline Toggle */}
                        <button
                            onClick={handleToggleAvailability}
                            disabled={toggling}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all shadow-sm ${
                                availability === "online"
                                    ? "bg-emerald-500 text-white ring-2 ring-emerald-400/30"
                                    : availability === "on_delivery"
                                      ? "bg-purple-600 text-white ring-2 ring-purple-400/30"
                                      : "bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-700"
                            }`}
                            title="Toggle Online / Offline status"
                        >
                            <span
                                className={`w-2.5 h-2.5 rounded-full ${
                                    availability === "online"
                                        ? "bg-white animate-pulse"
                                        : availability === "on_delivery"
                                          ? "bg-yellow-300 animate-ping"
                                          : "bg-gray-400"
                                }`}
                            />
                            <span className="uppercase tracking-wider">
                                {availability === "on_delivery" ? "On Delivery" : availability}
                            </span>
                        </button>

                        {/* Theme Toggle */}
                        <button
                            onClick={toggleTheme}
                            className="w-9 h-9 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800/80 dark:hover:bg-gray-800 border border-gray-200 dark:border-gray-700 text-amber-500 transition-colors"
                            aria-label="Toggle theme"
                        >
                            {dark ? <FaSun size={15} /> : <FaMoon size={15} />}
                        </button>

                        {/* Notifications Bell */}
                        <div className="relative">
                            <button
                                onClick={() => setShowNotifs(!showNotifs)}
                                className="relative w-9 h-9 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800/80 dark:hover:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 transition-colors"
                                aria-label="Notifications"
                            >
                                <FaBell size={15} />
                                {unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center animate-bounce">
                                        {unreadCount}
                                    </span>
                                )}
                            </button>

                            {/* Notifications Drawer */}
                            {showNotifs && (
                                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-gray-200 dark:border-amber-500/20 overflow-hidden z-50 animate-scale-in">
                                    <div className="p-3 bg-amber-500/10 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                                        <p className="font-bold text-xs uppercase tracking-wider text-gray-900 dark:text-white">
                                            Fleet Notifications
                                        </p>
                                        <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                                            {notifications.length} alerts
                                        </span>
                                    </div>
                                    <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800 text-xs">
                                        {notifications.length === 0 ? (
                                            <p className="p-4 text-center text-gray-400">No new notifications.</p>
                                        ) : (
                                            notifications.map((n) => (
                                                <div
                                                    key={n._id || n.createdAt}
                                                    className="p-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                                                >
                                                    <p className="font-bold text-gray-900 dark:text-white">{n.title}</p>
                                                    <p className="text-gray-600 dark:text-gray-400 mt-0.5">{n.message}</p>
                                                    <span className="text-[10px] text-gray-400 font-mono mt-1 block">
                                                        {new Date(n.createdAt).toLocaleTimeString([], {
                                                            hour: "2-digit",
                                                            minute: "2-digit",
                                                        })}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Logout Button */}
                        <button
                            onClick={handleLogout}
                            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 text-xs font-bold transition-colors"
                            title="Sign out of delivery portal"
                        >
                            <FaSignOutAlt size={12} />
                            <span>Logout</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Desktop Navigation Sub-bar */}
            <div className="hidden md:block bg-white/70 dark:bg-[#0e1422]/70 border-b border-gray-200 dark:border-gray-800">
                <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
                    <nav className="flex gap-2 py-2">
                        {navItems.map(({ to, label, icon: Icon }) => {
                            const active = location.pathname === to;
                            return (
                                <Link
                                    key={to}
                                    to={to}
                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                                        active
                                            ? "bg-gradient-to-r from-amber-500 to-yellow-400 text-gray-950 shadow-md shadow-amber-500/20"
                                            : "text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-gray-800/60"
                                    }`}
                                >
                                    <Icon size={14} />
                                    <span>{label}</span>
                                </Link>
                            );
                        })}
                    </nav>

                    {partner && (
                        <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                            <span>
                                Agent: <strong className="text-gray-900 dark:text-white">{partner.fullName}</strong>
                            </span>
                            <span>•</span>
                            <span className="font-mono">{partner.vehicleType} ({partner.vehicleNumber})</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content Area */}
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-20 md:pb-8">
                {title && (
                    <div className="mb-6">
                        <div className="flex items-center gap-3">
                            <span className="w-1.5 h-8 rounded-full bg-gradient-to-b from-amber-400 to-amber-600 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
                                {title}
                            </h1>
                        </div>
                        {subtitle && (
                            <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 pl-4 font-medium">
                                {subtitle}
                            </p>
                        )}
                    </div>
                )}
                {children}
            </main>

            {/* Mobile Bottom Navigation Bar (Optimized for 1-handed smartphone delivery use) */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0b0f17]/95 backdrop-blur-xl border-t border-gray-200 dark:border-gray-800 shadow-2xl safe-area-pb">
                <div className="flex justify-around py-2 max-w-md mx-auto">
                    {navItems.map(({ to, label, icon: Icon }) => {
                        const active = location.pathname === to;
                        return (
                            <Link
                                key={to}
                                to={to}
                                className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition-all relative ${
                                    active
                                        ? "text-amber-600 dark:text-amber-400 font-bold"
                                        : "text-gray-500 hover:text-amber-600 dark:text-gray-400 dark:hover:text-amber-300"
                                }`}
                            >
                                <Icon size={19} className={active ? "drop-shadow-[0_0_8px_rgba(245,158,11,0.6)]" : ""} />
                                <span className="text-[11px] font-medium tracking-tight">{label}</span>
                                {active && (
                                    <span className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.9)]" />
                                )}
                            </Link>
                        );
                    })}
                    <button
                        onClick={handleLogout}
                        className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-red-500 dark:text-red-400"
                    >
                        <FaSignOutAlt size={19} />
                        <span className="text-[11px] font-medium tracking-tight">Logout</span>
                    </button>
                </div>
            </nav>
        </div>
    );
};

export default DeliveryLayout;
