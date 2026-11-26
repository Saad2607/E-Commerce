import { Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";

export const ProtectedRoute = ({ children }) => {
    const { user } = useSelector((state) => state.auth);
    const location = useLocation();

    if (!user) {
        return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }

    if (user.isVerified === false) {
        return <Navigate to={`/verify-email?email=${encodeURIComponent(user.email || "")}`} replace />;
    }

    // Delivery partners should use their dedicated portal
    if (user.role === "delivery_partner") {
        return <Navigate to="/delivery/dashboard" replace />;
    }

    return children;
};

export const AdminRoute = ({ children }) => {
    const { user } = useSelector((state) => state.auth);
    const location = useLocation();

    if (!user) {
        return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }

    if (user.isVerified === false) {
        return <Navigate to={`/verify-email?email=${encodeURIComponent(user.email || "")}`} replace />;
    }

    if (user.role === "delivery_partner") {
        return <Navigate to="/delivery/dashboard" replace />;
    }

    if (!user.isAdmin && user.role !== "admin") {
        return <Navigate to="/" replace />;
    }

    return children;
};

export const DeliveryRoute = ({ children }) => {
    const { user } = useSelector((state) => state.auth);
    const location = useLocation();

    if (!user) {
        return <Navigate to="/login" state={{ from: location.pathname, role: "delivery_partner" }} replace />;
    }

    if (user.isVerified === false) {
        return <Navigate to={`/verify-email?email=${encodeURIComponent(user.email || "")}`} replace />;
    }

    if (user.role !== "delivery_partner") {
        return <Navigate to={user.isAdmin ? "/admin" : "/"} replace />;
    }

    return children;
};
