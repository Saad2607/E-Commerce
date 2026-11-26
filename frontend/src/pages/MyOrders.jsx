import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import API from "../services/api";
import { showSuccess, showError } from "../utils/toast";
import PageLayout from "../components/PageLayout";
import DeliveryTimeline from "../components/DeliveryTimeline";
import {
    FaTruck,
    FaShieldAlt,
    FaKey,
    FaChevronDown,
    FaChevronUp,
    FaStar,
    FaEdit,
    FaTrashAlt,
    FaTimes,
    FaCommentDots,
} from "react-icons/fa";

const statusColors = {
    Pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    Shipped: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    "Out for Delivery": "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    Delivered: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
};

const statusSteps = ["Pending", "Shipped", "Out for Delivery", "Delivered"];

const starSentiments = [
    "",
    "Poor 😞",
    "Fair 😐",
    "Good 🙂",
    "Very Good 😊",
    "Exceptional ⭐",
];

const quickReviewTags = [
    "✨ Exceptional Quality",
    "⚡ Fast Delivery",
    "📦 Secure Luxury Packaging",
    "👌 Exactly as Described",
    "💎 Value for Money",
];

const formatDate = (date) =>
    new Date(date).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
    });

const MyOrders = () => {
    const { user } = useSelector((state) => state.auth);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [downloadingId, setDownloadingId] = useState(null);
    const [expandedTimelines, setExpandedTimelines] = useState({});

    // Review Modal State
    const [reviewModalOpen, setReviewModalOpen] = useState(false);
    const [reviewItem, setReviewItem] = useState(null);
    const [reviewRating, setReviewRating] = useState(5);
    const [reviewHover, setReviewHover] = useState(0);
    const [reviewComment, setReviewComment] = useState("");
    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const [reviewIsEdit, setReviewIsEdit] = useState(false);

    const navigate = useNavigate();

    const fetchOrders = async () => {
        try {
            const { data } = await API.get("/orders/my");
            setOrders(data);
        } catch {
            showError("Failed to load orders");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, []);

    const toggleTimeline = (id) => {
        setExpandedTimelines((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const openReviewModal = (item, existingReview) => {
        const productId = item.product?._id || item.product;
        setReviewItem({
            productId,
            name: item.name || item.product?.name || "Product",
            image: item.image || item.product?.images?.[0] || "",
            price: item.price || item.product?.price || 0,
        });

        if (existingReview) {
            setReviewRating(existingReview.rating || 5);
            setReviewComment(existingReview.comment || "");
            setReviewIsEdit(true);
        } else {
            setReviewRating(5);
            setReviewComment("");
            setReviewIsEdit(false);
        }
        setReviewHover(0);
        setReviewModalOpen(true);
    };

    const closeReviewModal = () => {
        setReviewModalOpen(false);
        setReviewItem(null);
        setReviewRating(5);
        setReviewHover(0);
        setReviewComment("");
        setReviewIsEdit(false);
    };

    const handleQuickFeedback = (tag) => {
        setReviewComment((prev) => {
            if (!prev.trim()) return tag;
            if (prev.includes(tag)) return prev;
            return `${prev} · ${tag}`;
        });
    };

    const handleSubmitReview = async (e) => {
        if (e) e.preventDefault();
        if (!reviewItem?.productId) return;
        if (!reviewRating || reviewRating < 1 || reviewRating > 5) {
            return showError("Please select a star rating between 1 and 5 ⭐");
        }

        try {
            setReviewSubmitting(true);
            await API.post(`/products/${reviewItem.productId}/reviews`, {
                rating: reviewRating,
                comment: reviewComment,
            });
            showSuccess(reviewIsEdit ? "Review updated ⭐" : "Review feedback submitted ⭐");
            closeReviewModal();
            fetchOrders();
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to submit review");
        } finally {
            setReviewSubmitting(false);
        }
    };

    const handleDeleteReview = async (productId) => {
        if (!window.confirm("Are you sure you want to delete your review?")) return;
        try {
            await API.delete(`/products/${productId}/reviews`);
            showSuccess("Review removed");
            fetchOrders();
        } catch (err) {
            showError(err.response?.data?.msg || "Failed to delete review");
        }
    };

    const downloadInvoice = async (orderId) => {
        try {
            setDownloadingId(orderId);
            const response = await API.get(`/orders/${orderId}/invoice`, {
                responseType: "blob",
            });

            const blob = response.data;
            const contentType = response.headers["content-type"] || "";

            if (!contentType.includes("application/pdf")) {
                const text = await blob.text();
                let message = "Could not download invoice";
                try {
                    const json = JSON.parse(text);
                    message = json.msg || json.message || message;
                } catch {
                    if (text) message = text;
                }
                throw new Error(message);
            }

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `QuickKart-Invoice-${orderId}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            showSuccess("Invoice downloaded");
        } catch (err) {
            let message = "Could not download invoice";
            const data = err.response?.data;
            if (data instanceof Blob) {
                try {
                    const text = await data.text();
                    const json = JSON.parse(text);
                    message = json.msg || json.message || message;
                } catch {
                    /* keep default message */
                }
            } else if (err.response?.data?.msg || err.response?.data?.message) {
                message = err.response.data.msg || err.response.data.message;
            } else if (err.message) {
                message = err.message;
            }
            showError(message);
        } finally {
            setDownloadingId(null);
        }
    };

    return (
        <PageLayout title="My Orders" subtitle="Track your orders and download invoices" maxWidth="max-w-5xl">
            {loading ? (
                <div className="qk-card p-12 text-center">
                    <p className="text-gray-500 dark:text-gray-400">Loading your orders...</p>
                </div>
            ) : orders.length === 0 ? (
                <div className="qk-card p-12 text-center">
                    <p className="text-5xl mb-4">📦</p>
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                        No orders yet
                    </h2>
                    <p className="text-gray-500 dark:text-gray-400 mb-6">
                        When you place an order, it will show up here.
                    </p>
                    <button
                        onClick={() => navigate("/")}
                        className="qk-btn-primary px-6 py-2.5"
                    >
                        Start Shopping
                    </button>
                </div>
            ) : (
                <div className="space-y-6">
                    {orders.map((order) => {
                        const currentStep = statusSteps.indexOf(order.status);
                        const isCod = order.paymentMethod === "Cash on Delivery" || order.paymentMethod === "COD";
                        const isOutForDelivery = order.deliveryStatus === "out_for_delivery" || order.status === "Out for Delivery";
                        const assignedAgent = order.deliveryPartner?.partnerId;
                        const isTimelineOpen = Boolean(expandedTimelines[order._id]);

                        return (
                            <div
                                key={order._id}
                                className="qk-card overflow-hidden border-gray-200 dark:border-gray-800/90 shadow-xl"
                            >
                                {/* Order Header */}
                                <div className="bg-gradient-to-r from-amber-500/10 via-gray-50 to-gray-50 dark:via-[#111827] dark:to-[#111827] px-4 sm:px-6 py-3.5 sm:py-4.5 flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-gray-200 dark:border-gray-800">
                                    <div>
                                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400">
                                            Verified Purchase
                                        </span>
                                        <p className="font-mono text-xs sm:text-sm text-gray-900 dark:text-white font-bold mt-0.5 truncate max-w-[200px] sm:max-w-none">
                                            ID: {order._id}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white gold-gradient-text">
                                            ₹{order.totalPrice?.toLocaleString("en-IN")}
                                        </p>
                                        <span
                                            className={`inline-block mt-1 px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] sm:text-xs font-bold ${
                                                statusColors[order.status] || statusColors.Pending
                                            }`}
                                        >
                                            {order.status}
                                        </span>
                                    </div>
                                </div>

                                {/* Order Details & Stepper */}
                                <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-gray-200 dark:border-gray-800">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-sm mb-6">
                                        <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#0b0f17]/80 border border-gray-200 dark:border-gray-800/80">
                                            <p className="text-gray-500 dark:text-gray-400 text-[10px] uppercase tracking-wider font-semibold">
                                                Order Timestamp
                                            </p>
                                            <p className="font-bold text-gray-900 dark:text-white text-xs mt-1">
                                                {formatDate(order.createdAt)}
                                            </p>
                                        </div>
                                        <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#0b0f17]/80 border border-gray-200 dark:border-gray-800/80">
                                            <p className="text-gray-500 dark:text-gray-400 text-[10px] uppercase tracking-wider font-semibold">
                                                Payment Method & Status
                                            </p>
                                            <p className="font-bold text-gray-900 dark:text-white text-xs mt-1">
                                                {order.isPaid
                                                    ? `✅ Paid via ${order.paymentMethod || "Online"}`
                                                    : isCod
                                                    ? "💵 Cash on Delivery (Due on Delivery)"
                                                    : "⏳ Payment Pending"}
                                            </p>
                                        </div>
                                        <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#0b0f17]/80 border border-gray-200 dark:border-gray-800/80">
                                            <p className="text-gray-500 dark:text-gray-400 text-[10px] uppercase tracking-wider font-semibold">
                                                Delivery Partner
                                            </p>
                                            <p className="font-bold text-gray-900 dark:text-white text-xs mt-1 flex items-center gap-1.5">
                                                <FaTruck className="text-amber-500 shrink-0" size={12} />
                                                <span>
                                                    {assignedAgent?.fullName
                                                        ? `${assignedAgent.fullName} (${assignedAgent.vehicleType || "Express"})`
                                                        : "Standard QuickKart Logistics"}
                                                </span>
                                            </p>
                                        </div>
                                    </div>

                                    {/* Out for Delivery Customer Banner with OTP Notice */}
                                    {isOutForDelivery && order.status !== "Delivered" && (
                                        <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-purple-500/15 via-indigo-500/10 to-amber-500/15 border border-purple-500/30 text-purple-900 dark:text-purple-200 text-xs flex items-start gap-3">
                                            <div className="w-8 h-8 rounded-lg bg-purple-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                                                <FaKey size={14} />
                                            </div>
                                            <div>
                                                <p className="font-black text-sm text-purple-950 dark:text-purple-100">
                                                    Package Out for Delivery Today! 🚚
                                                </p>
                                                <p className="mt-1 leading-relaxed text-purple-800 dark:text-purple-300">
                                                    Your delivery agent is en route. A secure <strong>6-digit Delivery Confirmation Code</strong> has been dispatched to your email address. Please share this OTP with the driver once you receive your parcel.
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Status Stepper */}
                                    <div className="pt-2 pb-1">
                                        <div className="flex items-center justify-between">
                                            {statusSteps.map((step, index) => (
                                                <div
                                                    key={step}
                                                    className="flex flex-col items-center flex-1 relative"
                                                >
                                                    {index > 0 && (
                                                        <div
                                                            className={`absolute top-3.5 right-1/2 w-full h-0.5 -translate-y-1/2 ${
                                                                index <= currentStep
                                                                    ? "bg-gradient-to-r from-amber-500 to-yellow-400 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                                                                    : "bg-gray-200 dark:bg-gray-800"
                                                            }`}
                                                            style={{ width: "calc(100% - 28px)", right: "50%" }}
                                                        />
                                                    )}
                                                    <div
                                                        className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                                                            index <= currentStep
                                                                ? "bg-gradient-to-tr from-amber-500 to-yellow-300 text-gray-950 shadow-gold-sm"
                                                                : "bg-gray-200 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-gray-700"
                                                        }`}
                                                    >
                                                        {index < currentStep ? "✓" : index + 1}
                                                    </div>
                                                    <p
                                                        className={`mt-2 text-[10px] sm:text-xs text-center font-medium ${
                                                            index <= currentStep
                                                                ? "text-amber-600 dark:text-amber-400 font-bold"
                                                                : "text-gray-500"
                                                        }`}
                                                    >
                                                        {step}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Toggle Full Timeline */}
                                    <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800/80 flex justify-end">
                                        <button
                                            onClick={() => toggleTimeline(order._id)}
                                            className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1.5"
                                        >
                                            <span>{isTimelineOpen ? "Hide Detailed Tracking" : "Track Delivery Progress"}</span>
                                            {isTimelineOpen ? <FaChevronUp size={10} /> : <FaChevronDown size={10} />}
                                        </button>
                                    </div>

                                    {/* Expanded Timeline Component */}
                                    {isTimelineOpen && (
                                        <div className="mt-4 p-4 rounded-xl bg-gray-50 dark:bg-[#111827] border border-gray-200 dark:border-gray-800">
                                            <DeliveryTimeline order={order} />
                                        </div>
                                    )}
                                </div>

                                {/* Order Items */}
                                <div className="px-4 sm:px-6 py-4 sm:py-5 space-y-3 bg-gray-50/50 dark:bg-[#0b0f17]/40">
                                    {order.orderItems.map((item) => {
                                        const isOrderDelivered =
                                            order.status === "Delivered" ||
                                            order.isDelivered ||
                                            order.deliveryStatus === "delivered";
                                        const productObj = typeof item.product === "object" ? item.product : null;
                                        const productId = productObj?._id || item.product;
                                        const userReview = productObj?.reviews?.find(
                                            (r) =>
                                                (r.user?._id || r.user)?.toString() ===
                                                (user?._id || user?.id)?.toString()
                                        );

                                        return (
                                            <div
                                                key={item._id}
                                                className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#0b0f17]/90 border border-gray-200 dark:border-gray-800/80 shadow-sm flex flex-col justify-between"
                                            >
                                                <div className="flex items-center gap-3 sm:gap-4">
                                                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-gradient-to-b from-gray-100 to-gray-200 dark:from-[#161f30]/60 dark:to-[#0b0f17] p-1.5 flex items-center justify-center shrink-0 border border-gray-200 dark:border-gray-800">
                                                        <img
                                                            src={item.image || item.product?.images?.[0]}
                                                            alt={item.name || item.product?.name}
                                                            className="max-h-full max-w-full object-contain filter drop-shadow"
                                                        />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-bold text-gray-900 dark:text-white text-xs sm:text-sm truncate">
                                                            {item.name || item.product?.name}
                                                        </p>
                                                        <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                                            Qty: <span className="font-mono text-gray-900 dark:text-white">{item.qty}</span> · ₹{(item.price || item.product?.price)?.toLocaleString("en-IN")}
                                                        </p>
                                                    </div>
                                                    <p className="font-extrabold text-gray-900 dark:text-white text-xs sm:text-sm gold-gradient-text shrink-0">
                                                        ₹{((item.price || item.product?.price) * item.qty).toLocaleString("en-IN")}
                                                    </p>
                                                </div>

                                                {/* Delivered Product Review Feedback Section */}
                                                {isOrderDelivered && (
                                                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                                                        {userReview ? (
                                                            <div className="p-3 rounded-lg bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                                <div className="space-y-1">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                                                            <FaStar className="text-amber-400" size={11} /> Verified Feedback
                                                                        </span>
                                                                        <div className="flex items-center gap-0.5">
                                                                            {[1, 2, 3, 4, 5].map((s) => (
                                                                                <FaStar
                                                                                    key={s}
                                                                                    size={11}
                                                                                    className={
                                                                                        s <= userReview.rating
                                                                                            ? "text-amber-400 fill-current"
                                                                                            : "text-gray-300 dark:text-gray-700"
                                                                                    }
                                                                                />
                                                                            ))}
                                                                        </div>
                                                                        <span className="text-xs font-bold text-gray-900 dark:text-white">
                                                                            {userReview.rating}/5
                                                                        </span>
                                                                    </div>
                                                                    {userReview.comment ? (
                                                                        <p className="text-xs text-gray-700 dark:text-gray-300 italic">
                                                                            "{userReview.comment}"
                                                                        </p>
                                                                    ) : (
                                                                        <p className="text-xs text-gray-400 italic">No written comment provided.</p>
                                                                    )}
                                                                </div>
                                                                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                                                    <button
                                                                        onClick={() => openReviewModal(item, userReview)}
                                                                        className="text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition-all flex items-center gap-1.5 shadow-sm"
                                                                    >
                                                                        <FaEdit size={11} /> Edit Review
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleDeleteReview(productId)}
                                                                        className="text-xs p-1.5 rounded-lg text-gray-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                                                        title="Delete Review"
                                                                    >
                                                                        <FaTrashAlt size={11} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="p-2.5 sm:p-3 rounded-lg bg-amber-500/5 dark:bg-[#111827]/80 border border-amber-500/20 flex flex-wrap items-center justify-between gap-2.5">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="w-6 h-6 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                                                                        <FaStar size={11} />
                                                                    </span>
                                                                    <div>
                                                                        <p className="text-xs font-bold text-gray-900 dark:text-white">
                                                                            How was your delivered product?
                                                                        </p>
                                                                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                                                            Share your review & feedback to help others.
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <button
                                                                    onClick={() => openReviewModal(item, null)}
                                                                    className="text-xs font-bold px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-gray-950 shadow-gold-sm transition-all flex items-center gap-1.5"
                                                                >
                                                                    <FaStar size={11} /> Rate & Review Product
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Order Footer & Actions */}
                                <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-gray-50 dark:bg-[#111827] flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-t border-gray-200 dark:border-gray-800">
                                    <p className="text-xs text-gray-600 dark:text-gray-400">
                                        Includes {order.orderItems.length} item{order.orderItems.length !== 1 ? "s" : ""} · Total:{" "}
                                        <span className="font-black text-gray-900 dark:text-white text-sm">
                                            ₹{order.totalPrice?.toLocaleString("en-IN")}
                                        </span>
                                    </p>

                                    {(order.isPaid || isCod) && (
                                        <button
                                            onClick={() => downloadInvoice(order._id)}
                                            disabled={downloadingId === order._id}
                                            className="qk-btn-primary px-5 py-2.5 text-xs uppercase tracking-wider font-extrabold inline-flex items-center gap-2 shadow-md disabled:opacity-50"
                                        >
                                            📄 {downloadingId === order._id ? "Generating PDF..." : "Download Tax Invoice"}
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Review & Feedback Modal */}
            {reviewModalOpen && reviewItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
                    <div className="qk-card w-full max-w-lg p-5 sm:p-6 border-amber-500/30 dark:border-amber-500/30 shadow-2xl relative">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-gray-800">
                            <div className="flex items-center gap-2">
                                <span className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center">
                                    <FaStar size={14} />
                                </span>
                                <div>
                                    <h3 className="font-bold text-base text-gray-900 dark:text-white">
                                        {reviewIsEdit ? "Update Product Feedback" : "Rate & Review Product"}
                                    </h3>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        Verified purchase review for QuickKart
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={closeReviewModal}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                            >
                                <FaTimes size={16} />
                            </button>
                        </div>

                        {/* Product Mini Preview */}
                        <div className="my-4 p-3 rounded-xl bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-800 flex items-center gap-3">
                            <div className="w-12 h-12 rounded-lg bg-white dark:bg-[#161f30] p-1 flex items-center justify-center shrink-0 border border-gray-200 dark:border-gray-800">
                                <img
                                    src={reviewItem.image}
                                    alt={reviewItem.name}
                                    className="max-h-full max-w-full object-contain"
                                />
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                                    {reviewItem.name}
                                </p>
                                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                    ₹{reviewItem.price?.toLocaleString("en-IN")}
                                </p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmitReview} className="space-y-4">
                            {/* Interactive Star Picker */}
                            <div className="text-center py-2 bg-gradient-to-b from-amber-500/5 to-transparent rounded-xl border border-amber-500/10">
                                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                                    Your Rating
                                </p>
                                <div className="flex justify-center gap-2">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            type="button"
                                            key={star}
                                            onClick={() => setReviewRating(star)}
                                            onMouseEnter={() => setReviewHover(star)}
                                            onMouseLeave={() => setReviewHover(0)}
                                            className="p-1 transition-transform transform hover:scale-125 focus:outline-none"
                                        >
                                            <FaStar
                                                size={28}
                                                className={`transition-colors duration-150 ${
                                                    star <= (reviewHover || reviewRating)
                                                        ? "text-amber-400 drop-shadow-[0_0_8px_rgba(245,158,11,0.7)]"
                                                        : "text-gray-300 dark:text-gray-700 hover:text-gray-400"
                                                }`}
                                            />
                                        </button>
                                    ))}
                                </div>
                                <p className="mt-2 text-xs font-bold text-amber-600 dark:text-amber-400">
                                    {starSentiments[reviewHover || reviewRating]}
                                </p>
                            </div>

                            {/* Quick Feedback Chips */}
                            <div>
                                <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">
                                    Quick Feedback Tags (click to add):
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    {quickReviewTags.map((tag) => (
                                        <button
                                            type="button"
                                            key={tag}
                                            onClick={() => handleQuickFeedback(tag)}
                                            className="text-[11px] px-2.5 py-1 rounded-full bg-gray-100 hover:bg-amber-100 text-gray-700 hover:text-amber-800 dark:bg-gray-800/80 dark:hover:bg-amber-900/40 dark:text-gray-300 dark:hover:text-amber-300 border border-gray-200 dark:border-gray-700 transition-colors"
                                        >
                                            + {tag}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Review Comment Textarea */}
                            <div>
                                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                                    Detailed Review & Comments
                                </label>
                                <textarea
                                    rows={3}
                                    value={reviewComment}
                                    onChange={(e) => setReviewComment(e.target.value)}
                                    placeholder="Tell us about the product quality, delivery experience, packaging, or value for money..."
                                    className="qk-input resize-none w-full text-xs"
                                />
                            </div>

                            {/* Modal Actions */}
                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200 dark:border-gray-800">
                                <button
                                    type="button"
                                    onClick={closeReviewModal}
                                    className="px-4 py-2 text-xs font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={reviewSubmitting}
                                    className="qk-btn-primary px-5 py-2 text-xs font-bold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50"
                                >
                                    {reviewSubmitting ? (
                                        "Saving..."
                                    ) : (
                                        <>
                                            <FaStar size={12} />
                                            {reviewIsEdit ? "Update Review" : "Submit Feedback"}
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </PageLayout>
    );
};

export default MyOrders;
