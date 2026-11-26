import {
    FaBox as BoxIcon,
    FaCheckCircle as CheckIcon,
    FaTruck as TruckIcon,
    FaShippingFast as FastIcon,
    FaUserCheck as UserCheckIcon,
    FaExclamationTriangle as AlertIcon,
} from "react-icons/fa";

const formatDate = (date) => {
    if (!date) return "";
    return new Date(date).toLocaleString("en-IN", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const DeliveryTimeline = ({ order, compact = false }) => {
    if (!order) return null;

    const timeline = order.deliveryTimeline || [];
    const status = order.deliveryStatus || "unassigned";
    const isFailed = status === "failed";
    const isDelivered = status === "delivered" || order.status === "Delivered";

    // Sequence stages
    const stages = [
        {
            key: "created",
            label: "Order Placed",
            icon: BoxIcon,
            completed: true,
            time: order.createdAt,
            note: "Order received & verified",
        },
        {
            key: "assigned",
            label: "Partner Assigned",
            icon: UserCheckIcon,
            completed:
                ["assigned", "accepted", "pickup_pending", "picked_up", "out_for_delivery", "delivered"].includes(
                    status
                ) || Boolean(order.deliveryPartner?.assignedAt),
            current: status === "assigned" || status === "accepted",
            time: order.deliveryPartner?.assignedAt,
            note: order.deliveryPartner?.partnerId?.fullName
                ? `Assigned to ${order.deliveryPartner.partnerId.fullName}`
                : "Awaiting fleet dispatch",
        },
        {
            key: "picked_up",
            label: "Picked Up",
            icon: TruckIcon,
            completed:
                ["picked_up", "out_for_delivery", "delivered"].includes(status) ||
                Boolean(order.deliveryPartner?.pickedUpAt),
            current: status === "picked_up",
            time: order.deliveryPartner?.pickedUpAt,
            note: "In transit from fulfillment hub",
        },
        {
            key: "out_for_delivery",
            label: "Out for Delivery",
            icon: FastIcon,
            completed: ["out_for_delivery", "delivered"].includes(status) || Boolean(order.deliveryPartner?.outForDeliveryAt),
            current: status === "out_for_delivery",
            time: order.deliveryPartner?.outForDeliveryAt,
            note: status === "out_for_delivery" ? "Agent en route with your package" : "Departed for delivery",
        },
        {
            key: isFailed ? "failed" : "delivered",
            label: isFailed ? "Delivery Attempt" : "Delivered",
            icon: isFailed ? AlertIcon : CheckIcon,
            completed: isDelivered || isFailed,
            current: isDelivered || isFailed,
            time: isFailed ? order.deliveryPartner?.failedAt : (order.deliveredAt || order.deliveryPartner?.deliveredAt),
            note: isFailed
                ? `Attempt failed: ${order.deliveryFailureReason || "Unavailable"}`
                : "Doorstep delivery confirmed",
            isAlert: isFailed,
        },
    ];

    if (compact) {
        return (
            <div className="flex items-center justify-between gap-1 w-full text-xs py-2">
                {stages.map((stage, idx) => {
                    const isLast = idx === stages.length - 1;
                    const Icon = stage.icon;

                    return (
                        <div key={stage.key} className="flex-1 flex items-center">
                            <div className="flex flex-col items-center flex-1">
                                <div
                                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs transition-all ${
                                        stage.isAlert
                                            ? "bg-red-500 text-white shadow-md shadow-red-500/30"
                                            : stage.completed
                                              ? "bg-gradient-to-tr from-amber-500 to-yellow-400 text-gray-950 font-bold shadow-md shadow-amber-500/20"
                                              : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500 border border-gray-300 dark:border-gray-700"
                                    }`}
                                >
                                    <Icon size={12} />
                                </div>
                                <span
                                    className={`text-[10px] mt-1 text-center font-semibold leading-tight line-clamp-1 ${
                                        stage.current
                                            ? "text-amber-600 dark:text-amber-400 font-bold"
                                            : "text-gray-500 dark:text-gray-400"
                                    }`}
                                >
                                    {stage.label}
                                </span>
                            </div>
                            {!isLast && (
                                <div
                                    className={`h-0.5 flex-1 mx-1 ${
                                        stage.completed
                                            ? "bg-amber-400 dark:bg-amber-500"
                                            : "bg-gray-200 dark:bg-gray-800"
                                    }`}
                                />
                            )}
                        </div>
                    );
                })}
            </div>
        );
    }

    return (
        <div className="py-4">
            <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:left-3 sm:before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-gradient-to-b before:from-amber-400 before:via-amber-500/50 before:to-gray-200 dark:before:to-gray-800">
                {stages.map((stage) => {
                    const Icon = stage.icon;

                    return (
                        <div key={stage.key} className="relative flex items-start gap-4">
                            {/* Marker Icon */}
                            <div
                                className={`absolute -left-6 sm:-left-8 w-6 sm:w-8 h-6 sm:h-8 rounded-full flex items-center justify-center text-xs transition-all ${
                                    stage.isAlert
                                        ? "bg-red-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.5)] ring-4 ring-red-500/20"
                                        : stage.completed
                                          ? "bg-gradient-to-tr from-amber-500 to-yellow-400 text-gray-950 font-bold shadow-md shadow-amber-500/30"
                                          : "bg-gray-100 dark:bg-gray-900 text-gray-400 dark:text-gray-600 border border-gray-300 dark:border-gray-800"
                                }`}
                            >
                                <Icon size={stage.isAlert ? 12 : 13} />
                            </div>

                            {/* Stage Details */}
                            <div className="flex-1 pt-0.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p
                                        className={`text-sm font-bold tracking-tight ${
                                            stage.isAlert
                                                ? "text-red-600 dark:text-red-400"
                                                : stage.current
                                                  ? "text-amber-600 dark:text-amber-400"
                                                  : stage.completed
                                                    ? "text-gray-900 dark:text-white"
                                                    : "text-gray-400 dark:text-gray-500"
                                        }`}
                                    >
                                        {stage.label}
                                    </p>
                                    {stage.time && (
                                        <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                                            {formatDate(stage.time)}
                                        </span>
                                    )}
                                </div>
                                {stage.note && (
                                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                                        {stage.note}
                                    </p>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Audit log entries if any additional timeline events exist */}
            {timeline.length > 0 && (
                <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800/80">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                        Activity Log
                    </p>
                    <div className="space-y-1.5 text-xs text-gray-600 dark:text-gray-400">
                        {timeline.map((event, idx) => (
                            <div key={idx} className="flex items-center justify-between text-[11px] py-0.5">
                                <span>
                                    <strong className="text-gray-800 dark:text-gray-200 capitalize">
                                        {event.status?.replace("_", " ")}
                                    </strong>{" "}
                                    {event.note ? `— ${event.note}` : ""}
                                </span>
                                <span className="text-gray-400 font-mono shrink-0 ml-2">
                                    {formatDate(event.timestamp)}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default DeliveryTimeline;
