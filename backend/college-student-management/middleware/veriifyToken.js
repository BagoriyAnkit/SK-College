const { Tokenverify } = require('../utils/jwt');
const User = require('../model/fronted/register');
const AdminUser = require('../model/admin/user');

// Exact public authentication endpoints that do not require an existing login token
const isPublicAuthRoute = (req) => {
    const rawUrl = (req.originalUrl || req.url || req.path || "").split("?")[0].toLowerCase();
    return (
        rawUrl === "/login" ||
        rawUrl === "/admin/login" ||
        rawUrl === "/user/login" ||
        rawUrl === "/register" ||
        rawUrl === "/forgot-password" ||
        rawUrl === "/reset-password" ||
        rawUrl.startsWith("/reset-password/") ||
        rawUrl.startsWith("/verify-reset-token/") ||
        rawUrl === "/admission/apply" ||
        rawUrl === "/apply" ||
        rawUrl.startsWith("/frontend/") ||
        rawUrl.startsWith("/uploads/")
    );
};

const verifyToken = async (req, res, next) => {
    try {
        // Allow public password-reset and authentication endpoints without requiring an existing token
        if (isPublicAuthRoute(req)) {
            return next();
        }

        const authHeader = req.headers.authorization || req.headers.token;

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                status: false,
                message: "Authentication token required"
            });
        }

        const token = authHeader.startsWith("Bearer ")
            ? authHeader.split(" ")[1]
            : authHeader;

        if (!token) {
            return res.status(401).json({
                success: false,
                status: false,
                message: "Authentication token required"
            });
        }

        const decoded = await Tokenverify(token);
        if (!decoded) {
            return res.status(401).json({
                success: false,
                status: false,
                message: "Invalid or expired token"
            });
        }

        // Enforce active account status and invalidate student tokens issued prior to password reset
        if (decoded.id && decoded.role === "student") {
            try {
                const userDoc = await User.findById(decoded.id).select("passwordChangedAt status studentId");
                if (userDoc) {
                    if (userDoc.status === "Inactive") {
                        return res.status(403).json({
                            success: false,
                            status: false,
                            message: "Your account is inactive. Please contact administration."
                        });
                    }
                    if (userDoc.passwordChangedAt && decoded.iat) {
                        const changedTimestamp = Math.floor(new Date(userDoc.passwordChangedAt).getTime() / 1000);
                        if (decoded.iat < changedTimestamp) {
                            return res.status(401).json({
                                success: false,
                                status: false,
                                message: "Password was recently reset. Please log in again with your new password."
                            });
                        }
                    }
                    if (userDoc.studentId && !decoded.studentId) {
                        decoded.studentId = userDoc.studentId;
                    }
                }
            } catch (userErr) {
                console.error("Token verification check error:", userErr);
            }
        } else if (decoded.id && ["admin", "hod", "teacher", "accountant", "subadmin", "staff"].includes(String(decoded.role || "").toLowerCase())) {
            try {
                const adminDoc = await AdminUser.findById(decoded.id).select("status role facultyId");
                if (adminDoc) {
                    if (adminDoc.status === "Inactive") {
                        return res.status(403).json({
                            success: false,
                            status: false,
                            message: "Your staff account is inactive. Please contact the system administrator."
                        });
                    }
                    decoded.role = String(adminDoc.role || decoded.role).toLowerCase();
                    if (adminDoc.facultyId && !decoded.facultyId) {
                        decoded.facultyId = adminDoc.facultyId;
                    }
                }
            } catch (adminErr) {
                console.error("Staff token verification check error:", adminErr);
            }
        }

        req.user = decoded;
        if (req.user && req.user.role) {
            req.user.role = String(req.user.role).toLowerCase();
        }
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            status: false,
            message: "Invalid or expired token"
        });
    }
};

const authorizeRoles = (...allowedRoles) => {
    const roles = allowedRoles.flat().map((r) => String(r).toLowerCase());
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            return res.status(401).json({
                success: false,
                status: false,
                message: "Authentication required"
            });
        }

        const userRole = String(req.user.role).toLowerCase();
        if (userRole === "admin" || roles.includes(userRole)) {
            return next();
        }

        return res.status(403).json({
            success: false,
            status: false,
            message: "Access forbidden: Insufficient permissions"
        });
    };
};

const verifyAdmin = (req, res, next) => {
    return verifyToken(req, res, () => {
        return authorizeRoles("admin")(req, res, next);
    });
};

verifyToken.verifyToken = verifyToken;
verifyToken.verifyAdmin = verifyAdmin;
verifyToken.authorizeRoles = authorizeRoles;

module.exports = verifyToken;
module.exports.verifyToken = verifyToken;
module.exports.verifyAdmin = verifyAdmin;
module.exports.authorizeRoles = authorizeRoles;
