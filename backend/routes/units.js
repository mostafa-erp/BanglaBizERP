
const express = require("express");
const { poolPromise, sql } = require("../db");

const router = express.Router();

// GET /api/units
// Authentication is applied in server.js.
// Always restrict results to the authenticated company.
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
                    UnitID,
                    CompanyID,
                    UnitCode,
                    UnitName,
                    DecimalPlaces,
                    IsActive,
                    CreatedDate
                FROM dbo.Units
                WHERE CompanyID = @companyId
                ORDER BY UnitName, UnitID
            `);

        return res.json({
            success: true,
            count: result.recordset.length,
            data: result.recordset
        });
    } catch (error) {
        console.error("Get units error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve units."
        });
    }
});

module.exports = router;
