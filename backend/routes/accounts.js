
const express = require("express");
const router = express.Router();

const { poolPromise, sql } = require("../db");

router.get("/", async (req, res) => {
    const companyId = Number(req.user?.companyId);

    if (!Number.isSafeInteger(companyId) || companyId <= 0) {
        return res.status(401).json({
            success: false,
            message: "A valid company context is required."
        });
    }

    try {
        const pool = await poolPromise;

        const result = await pool.request()
            .input("companyId", sql.Int, companyId)
            .query(`
                SELECT
                    AccountID,
                    CompanyID,
                    BranchID,
                    AccountCode,
                    AccountName,
                    AccountType,
                    ParentAccountID,
                    IsControlAccount,
                    IsActive,
                    CreatedDate
                FROM dbo.Accounts
                WHERE CompanyID = @companyId
                ORDER BY AccountCode, AccountID
            `);

        return res.json({
            success: true,
            count: result.recordset.length,
            data: result.recordset
        });
    } catch (error) {
        console.error("Get accounts error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve accounts."
        });
    }
});

module.exports = router;
