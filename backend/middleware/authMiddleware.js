
const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Authentication required. Please sign in."
        });
    }

    const token = authHeader.slice(7);
    const secret = process.env.JWT_SECRET;

    if (!secret || secret.length < 32) {
        console.error("JWT_SECRET is missing or too short.");

        return res.status(500).json({
            success: false,
            message: "Authentication is not configured."
        });
    }

    try {
        const decoded = jwt.verify(token, secret);

        if (!decoded.userId || !decoded.companyId || !decoded.role) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token."
            });
        }

        req.user = decoded;
        next();
       } catch (error) {
        console.error("JWT verification failed:", error.name);

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token. Please sign in again."
        });
    }
}

module.exports = authMiddleware;
