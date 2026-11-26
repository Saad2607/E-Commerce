const admin = (req, res, next) => {
    if (req.user && (req.user.isAdmin || req.user.role === "admin")) {
        return next();
    }
    return res.status(403).json({ msg: "Admin access only" });
};

module.exports = admin;
