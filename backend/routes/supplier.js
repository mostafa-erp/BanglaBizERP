
const express = require("express");
const router = express.Router();
const { sql, poolPromise } = require("../db");

function getAccess(req) {
    const companyId = Number(req.user?.companyId);
    const role = String(req.user?.role || "").toLowerCase();
    const isSuperAdmin = role === "super admin";
    const branchId = req.user?.branchId == null
        ? null
        : Number(req.user.branchId);

    if (!Number.isSafeInteger(companyId) || companyId <= 0) {
        return { error: "Invalid company access." };
    }

    if (
        !isSuperAdmin &&
        (!Number.isSafeInteger(branchId) || branchId <= 0)
    ) {
        return { error: "A valid branch is required." };
    }

    return { companyId, branchId, isSuperAdmin };
}

function validId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function getSupplierFields(body) {
    const fields = {
        SupplierCode: String(body.SupplierCode ?? "").trim(),
        SupplierName: String(body.SupplierName ?? "").trim(),
        SupplierCategoryID:
            body.SupplierCategoryID == null ||
            String(body.SupplierCategoryID).trim() === ""
                ? null
                : validId(body.SupplierCategoryID),
        ContactPerson: String(body.ContactPerson ?? "").trim(),
        Phone: String(body.Phone ?? "").trim(),
        Mobile: String(body.Mobile ?? "").trim(),
        Email: String(body.Email ?? "").trim(),
        Address: String(body.Address ?? "").trim(),
        City: String(body.City ?? "").trim(),
        District: String(body.District ?? "").trim(),
        BIN: String(body.BIN ?? "").trim(),
        TIN: String(body.TIN ?? "").trim(),
        CreditLimit: Number(body.CreditLimit ?? 0),
        OpeningBalance: Number(body.OpeningBalance ?? 0),
        OpeningBalanceType: String(
            body.OpeningBalanceType ?? "D"
        ).trim().toUpperCase()
    };

    const limits = {
        SupplierCode: 30,
        SupplierName: 200,
        ContactPerson: 150,
        Phone: 30,
        Mobile: 30,
        Email: 150,
        Address: 500,
        City: 100,
        District: 100,
        BIN: 50,
        TIN: 50
    };

    if (!fields.SupplierCode || !fields.SupplierName) {
        return { error: "Supplier Code and Supplier Name are required." };
    }

    for (const [key, limit] of Object.entries(limits)) {
        if (fields[key].length > limit) {
            return { error: `${key} cannot exceed ${limit} characters.` };
        }
    }

    if (
        body.SupplierCategoryID != null &&
        String(body.SupplierCategoryID).trim() !== "" &&
        fields.SupplierCategoryID === null
    ) {
        return { error: "Invalid Supplier Category." };
    }

    if (
        !Number.isFinite(fields.CreditLimit) ||
        fields.CreditLimit < 0
    ) {
        return { error: "Credit Limit must be a valid non-negative number." };
    }

    if (!Number.isFinite(fields.OpeningBalance)) {
        return { error: "Opening Balance must be a valid number." };
    }

    if (!["D", "C"].includes(fields.OpeningBalanceType)) {
        return { error: "Opening Balance Type must be D or C." };
    }

    return { fields };
}

async function validateCategory(pool, companyId, categoryId) {
    if (categoryId === null) return true;

    const result = await pool.request()
        .input("CategoryID", sql.Int, categoryId)
        .input("CompanyID", sql.Int, companyId)
        .query(`
            SELECT SupplierCategoryID
            FROM dbo.SupplierCategories
            WHERE SupplierCategoryID = @CategoryID
              AND CompanyID = @CompanyID
              AND IsActive = 1
        `);

    return result.recordset.length > 0;
}

// GET /api/suppliers/categories
router.get("/categories", async (req, res) => {
    const access = getAccess(req);
    if (access.error) {
        return res.status(403).json({
            success: false,
            message: access.error
        });
    }

    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input("CompanyID", sql.Int, access.companyId)
            .query(`
                SELECT SupplierCategoryID, CategoryCode, CategoryName
                FROM dbo.SupplierCategories
                WHERE CompanyID = @CompanyID
                  AND IsActive = 1
                ORDER BY CategoryName
            `);

        return res.json({
            success: true,
            data: result.recordset
        });
    } catch (error) {
        console.error("Supplier categories error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load supplier categories."
        });
    }
});

// GET /api/suppliers
router.get("/", async (req, res) => {
    const access = getAccess(req);
    if (access.error) {
        return res.status(403).json({
            success: false,
            message: access.error
        });
    }

    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input("CompanyID", sql.Int, access.companyId)
            .input("BranchID", sql.Int, access.branchId)
            .input("IsSuperAdmin", sql.Bit, access.isSuperAdmin)
            .query(`
                SELECT
                    s.SupplierID,
                    s.CompanyID,
                    s.BranchID,
                    s.SupplierCategoryID,
                    sc.CategoryName,
                    s.SupplierCode,
                    s.SupplierName,
                    s.ContactPerson,
                    s.Phone,
                    s.Mobile,
                    s.Email,
                    s.Address,
                    s.City,
                    s.District,
                    s.BIN,
                    s.TIN,
                    s.CreditLimit,
                    s.OpeningBalance,
                    s.OpeningBalanceType,
                    s.IsActive,
                    s.CreatedDate
                FROM dbo.Suppliers s
                LEFT JOIN dbo.SupplierCategories sc
                    ON sc.SupplierCategoryID = s.SupplierCategoryID
                   AND sc.CompanyID = s.CompanyID
                WHERE s.CompanyID = @CompanyID
                  AND s.IsActive = 1
                  AND (
                      @IsSuperAdmin = 1
                      OR s.BranchID = @BranchID
                      OR s.BranchID IS NULL
                  )
                ORDER BY s.SupplierName
            `);

        return res.json({
            success: true,
            data: result.recordset
        });
    } catch (error) {
        console.error("Supplier list error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load suppliers."
        });
    }
});

// POST /api/suppliers
router.post("/", async (req, res) => {
    const access = getAccess(req);
    if (access.error) {
        return res.status(403).json({
            success: false,
            message: access.error
        });
    }

    const validation = getSupplierFields(req.body);
    if (validation.error) {
        return res.status(400).json({
            success: false,
            message: validation.error
        });
    }

    const { fields } = validation;

    try {
        const pool = await poolPromise;

        if (!await validateCategory(
            pool,
            access.companyId,
            fields.SupplierCategoryID
        )) {
            return res.status(400).json({
                success: false,
                message: "The selected supplier category is invalid or inactive."
            });
        }

        const result = await pool.request()
            .input("CompanyID", sql.Int, access.companyId)
            .input(
                "BranchID",
                sql.Int,
                access.isSuperAdmin ? null : access.branchId
            )
            .input("SupplierCategoryID", sql.Int, fields.SupplierCategoryID)
            .input("SupplierCode", sql.NVarChar(30), fields.SupplierCode)
            .input("SupplierName", sql.NVarChar(200), fields.SupplierName)
            .input("ContactPerson", sql.NVarChar(150), fields.ContactPerson || null)
            .input("Phone", sql.NVarChar(30), fields.Phone || null)
            .input("Mobile", sql.NVarChar(30), fields.Mobile || null)
            .input("Email", sql.NVarChar(150), fields.Email || null)
            .input("Address", sql.NVarChar(500), fields.Address || null)
            .input("City", sql.NVarChar(100), fields.City || null)
            .input("District", sql.NVarChar(100), fields.District || null)
            .input("BIN", sql.NVarChar(50), fields.BIN || null)
            .input("TIN", sql.NVarChar(50), fields.TIN || null)
            .input("CreditLimit", sql.Decimal(18, 2), fields.CreditLimit)
            .input("OpeningBalance", sql.Decimal(18, 2), fields.OpeningBalance)
            .input("OpeningBalanceType", sql.Char(1), fields.OpeningBalanceType)
            .input("CreatedBy", sql.Int, validId(req.user?.userId))
            .query(`
                INSERT INTO dbo.Suppliers (
                    CompanyID, BranchID, SupplierCategoryID,
                    SupplierCode, SupplierName, ContactPerson,
                    Phone, Mobile, Email, Address, City, District,
                    BIN, TIN, CreditLimit, OpeningBalance,
                    OpeningBalanceType, CreatedBy
                )
                OUTPUT INSERTED.SupplierID,
                       INSERTED.SupplierCode,
                       INSERTED.SupplierName
                VALUES (
                    @CompanyID, @BranchID, @SupplierCategoryID,
                    @SupplierCode, @SupplierName, @ContactPerson,
                    @Phone, @Mobile, @Email, @Address, @City, @District,
                    @BIN, @TIN, @CreditLimit, @OpeningBalance,
                    @OpeningBalanceType, @CreatedBy
                )
            `);

        return res.status(201).json({
            success: true,
            message: "Supplier created successfully.",
            data: result.recordset[0]
        });
    } catch (error) {
        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                success: false,
                message: "A supplier with this code already exists."
            });
        }

        console.error("Create supplier error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to create supplier."
        });
    }
});

// PUT /api/suppliers/:id
router.put("/:id", async (req, res) => {
    const access = getAccess(req);
    if (access.error) {
        return res.status(403).json({
            success: false,
            message: access.error
        });
    }

    const supplierId = validId(req.params.id);
    if (!supplierId) {
        return res.status(400).json({
            success: false,
            message: "Invalid supplier ID."
        });
    }

    const validation = getSupplierFields(req.body);
    if (validation.error) {
        return res.status(400).json({
            success: false,
            message: validation.error
        });
    }

    const { fields } = validation;

    try {
        const pool = await poolPromise;

        if (!await validateCategory(
            pool,
            access.companyId,
            fields.SupplierCategoryID
        )) {
            return res.status(400).json({
                success: false,
                message: "The selected supplier category is invalid or inactive."
            });
        }

        const result = await pool.request()
            .input("SupplierID", sql.Int, supplierId)
            .input("CompanyID", sql.Int, access.companyId)
            .input("BranchID", sql.Int, access.branchId)
            .input("IsSuperAdmin", sql.Bit, access.isSuperAdmin)
            .input("SupplierCategoryID", sql.Int, fields.SupplierCategoryID)
            .input("SupplierCode", sql.NVarChar(30), fields.SupplierCode)
            .input("SupplierName", sql.NVarChar(200), fields.SupplierName)
            .input("ContactPerson", sql.NVarChar(150), fields.ContactPerson || null)
            .input("Phone", sql.NVarChar(30), fields.Phone || null)
            .input("Mobile", sql.NVarChar(30), fields.Mobile || null)
            .input("Email", sql.NVarChar(150), fields.Email || null)
            .input("Address", sql.NVarChar(500), fields.Address || null)
            .input("City", sql.NVarChar(100), fields.City || null)
            .input("District", sql.NVarChar(100), fields.District || null)
            .input("BIN", sql.NVarChar(50), fields.BIN || null)
            .input("TIN", sql.NVarChar(50), fields.TIN || null)
            .input("CreditLimit", sql.Decimal(18, 2), fields.CreditLimit)
            .input("OpeningBalance", sql.Decimal(18, 2), fields.OpeningBalance)
            .input("OpeningBalanceType", sql.Char(1), fields.OpeningBalanceType)
            .query(`
                UPDATE dbo.Suppliers
                SET
                    SupplierCategoryID = @SupplierCategoryID,
                    SupplierCode = @SupplierCode,
                    SupplierName = @SupplierName,
                    ContactPerson = @ContactPerson,
                    Phone = @Phone,
                    Mobile = @Mobile,
                    Email = @Email,
                    Address = @Address,
                    City = @City,
                    District = @District,
                    BIN = @BIN,
                    TIN = @TIN,
                    CreditLimit = @CreditLimit,
                    OpeningBalance = @OpeningBalance,
                    OpeningBalanceType = @OpeningBalanceType
                OUTPUT INSERTED.SupplierID,
                       INSERTED.SupplierCode,
                       INSERTED.SupplierName
                WHERE SupplierID = @SupplierID
                  AND CompanyID = @CompanyID
                  AND IsActive = 1
                  AND (
                      @IsSuperAdmin = 1
                      OR BranchID = @BranchID
                      OR BranchID IS NULL
                  )
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Supplier not found or you do not have access."
            });
        }

        return res.json({
            success: true,
            message: "Supplier updated successfully.",
            data: result.recordset[0]
        });
    } catch (error) {
        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                success: false,
                message: "A supplier with this code already exists."
            });
        }

        console.error("Update supplier error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to update supplier."
        });
    }
});

module.exports = router;
