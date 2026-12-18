
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { poolPromise } = require("../db");
const sql = require("mssql/msnodesqlv8");

const router = express.Router();

router.post("/login", async (req, res) => {
    const { username, password } = req.body || {};

    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        !username.trim() ||
        !password
    ) {
        return res.status(400).json({
            success: false,
            message: "Username and password are required."
        });
    }

    try {
        const pool = await poolPromise;

        const result = await pool.request()
            .input("username", sql.NVarChar(100), username.trim())
            .query(`
                SELECT
                    u.UserID,
                    u.UserName,
                    u.FullName,
                    u.CompanyID,
                    u.BranchID,
                    u.PasswordHash,
                    u.IsActive,
                    u.IsLocked,
                    r.RoleName
                FROM dbo.Users AS u
                LEFT JOIN dbo.UserRoles AS ur
                    ON ur.UserID = u.UserID
                LEFT JOIN dbo.Roles AS r
                    ON r.RoleID = ur.RoleID
                   AND r.IsActive = 1
                WHERE u.UserName = @username
            `);

        const user = result.recordset[0];

        if (
            !user ||
            !user.IsActive ||
            user.IsLocked ||
            !(await bcrypt.compare(password, user.PasswordHash))
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid username or password."
            });
        }

        if (!user.RoleName) {
            return res.status(403).json({
                success: false,
                message: "No active role is assigned to this account."
            });
        }

        const secret = process.env.JWT_SECRET;

        if (!secret || secret.length < 32) {
            console.error("JWT_SECRET is missing or too short.");
            return res.status(500).json({
                success: false,
                message: "Authentication is not configured."
            });
        }

        const token = jwt.sign(
            {
                userId: user.UserID,
                username: user.UserName,
                companyId: user.CompanyID,
                branchId: user.BranchID,
                role: user.RoleName
            },
            secret,
            { expiresIn: "8h" }
        );

        return res.json({
            success: true,
            message: "Login successful.",
            token,
            user: {
                userId: user.UserID,
                username: user.UserName,
                fullName: user.FullName,
                companyId: user.CompanyID,
                branchId: user.BranchID,
                role: user.RoleName
            }
        });
    } catch (error) {
        console.error("Login error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Login failed due to a server error."
        });
    }
});

module.exports = router;
