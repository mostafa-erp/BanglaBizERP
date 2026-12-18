const express = require("express");
const router = express.Router();

const { sql, poolPromise } = require("../db");

 // GET active customer categories for the authenticated company
router.get("/categories", async (req, res) => {
    try {
        const companyID = Number(req.user.companyId);

        if (!Number.isSafeInteger(companyID) || companyID <= 0) {
            return res.status(403).json({
                success: false,
                message: "Your company access is not configured."
            });
        }

        const pool = await poolPromise;

        const result = await pool.request()
            .input("CompanyID", sql.Int, companyID)
            .query(`
                SELECT
                    CustomerCategoryID,
                    CategoryCode,
                    CategoryName,
                    Description
                FROM dbo.CustomerCategories
                WHERE CompanyID = @CompanyID
                  AND IsActive = 1
                ORDER BY CategoryName;
            `);

        return res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error("Customer Categories API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load customer categories."
        });
    }
});

// GET active customers for the authenticated company
router.get("/", async (req, res) => {
    try {
        const companyID = Number(req.user.companyId);

        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        const branchID =
            req.user.branchId == null
                ? null
                : Number(req.user.branchId);

        if (
            !Number.isSafeInteger(companyID) ||
            companyID <= 0 ||
            (
                !isSuperAdmin &&
                (
                    !Number.isSafeInteger(branchID) ||
                    branchID <= 0
                )
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "Your company or branch access is not configured."
            });
        }

        const pool = await poolPromise;

        const result = await pool.request()
            .input("CompanyID", sql.Int, companyID)
            .input("BranchID", sql.Int, branchID)
            .input("IsSuperAdmin", sql.Bit, isSuperAdmin)
            .query(`
                SELECT
    c.CustomerID,
    c.CompanyID,
    c.BranchID,
    c.CustomerCategoryID,
    cc.CategoryName,
    c.CustomerCode,
    c.CustomerName,
    c.ContactPerson,
    c.Phone,
    c.Mobile,
    c.Email,
    c.Address,
    c.City,
    c.District,
    c.BIN,
    c.TIN,
    c.CreditLimit,
    c.OpeningBalance,
    c.OpeningBalanceType,
    c.IsActive,
    c.CreatedDate
FROM dbo.Customers AS c
LEFT JOIN dbo.CustomerCategories AS cc
    ON cc.CustomerCategoryID = c.CustomerCategoryID
   AND cc.CompanyID = c.CompanyID
WHERE c.CompanyID = @CompanyID
  AND (
      @IsSuperAdmin = 1
      OR c.BranchID = @BranchID
      OR c.BranchID IS NULL
  )
  AND c.IsActive = 1
ORDER BY c.CustomerName;
            `);

        return res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error("Customer API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load customers."
        });
    }
});


// POST: Create a new customer
router.post("/", async (req, res) => {
    try {
        const companyID = Number(req.user.companyId);
        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        const branchID =
            req.user.branchId == null
                ? null
                : Number(req.user.branchId);

        if (
            !Number.isSafeInteger(companyID) ||
            companyID <= 0 ||
            (
                !isSuperAdmin &&
                (!Number.isSafeInteger(branchID) || branchID <= 0)
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "Your company or branch access is not configured."
            });
        }

        const {
            CustomerCode,
            CustomerName,
            CustomerCategoryID,
            ContactPerson,
            Phone,
            Mobile,
            Email,
            Address,
            City,
            District,
            BIN,
            TIN,
            CreditLimit,
            OpeningBalance,
            OpeningBalanceType
        } = req.body;

        if (
            typeof CustomerCode !== "string" ||
            !CustomerCode.trim() ||
            typeof CustomerName !== "string" ||
            !CustomerName.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Customer Code and Customer Name are required."
            });
        }

        // Validate text lengths against dbo.Customers column sizes.
        const textLimits = {
            CustomerCode: 30,
            CustomerName: 200,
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

        for (const [field, maxLength] of Object.entries(textLimits)) {
            const value = req.body[field];

            if (
                value != null &&
                (
                    typeof value !== "string" ||
                    value.length > maxLength
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: `${field} must be text with at most ${maxLength} characters.`
                });
            }
        }

        const creditLimit = CreditLimit == null || CreditLimit === ""
            ? 0
            : Number(CreditLimit);

        const openingBalance =
            OpeningBalance == null || OpeningBalance === ""
                ? 0
                : Number(OpeningBalance);

        const balanceType = OpeningBalanceType || "D";

        if (
            !Number.isFinite(creditLimit) ||
            creditLimit < 0 ||
            !Number.isFinite(openingBalance) ||
            !["D", "C"].includes(balanceType)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please check Credit Limit and Opening Balance."
            });
        }

        const categoryID =
            CustomerCategoryID == null || CustomerCategoryID === ""
                ? null
                : Number(CustomerCategoryID);

        if (
            categoryID !== null &&
            (!Number.isSafeInteger(categoryID) || categoryID <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer category."
            });
        }

        const pool = await poolPromise;

        // Validate the category within the authenticated company.
        if (categoryID !== null) {
            const categoryResult = await pool.request()
                .input("CategoryID", sql.Int, categoryID)
                .input("CompanyID", sql.Int, companyID)
                .query(`
                    SELECT CustomerCategoryID
                    FROM dbo.CustomerCategories
                    WHERE CustomerCategoryID = @CategoryID
                      AND CompanyID = @CompanyID
                      AND IsActive = 1;
                `);

            if (categoryResult.recordset.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "The selected customer category is invalid."
                });
            }
        }

        // Create customer using company/branch from the authenticated session.
        const result = await pool.request()

            .input("CompanyID", sql.Int, companyID)
            .input("BranchID", sql.Int, isSuperAdmin ? null : branchID)
            .input("CustomerCategoryID", sql.Int, categoryID)
            .input("CustomerCode", sql.NVarChar(30), CustomerCode.trim())
            .input("CustomerName", sql.NVarChar(200), CustomerName.trim())
            .input("ContactPerson", sql.NVarChar(150), ContactPerson || null)
            .input("Phone", sql.NVarChar(30), Phone || null)
            .input("Mobile", sql.NVarChar(30), Mobile || null)
            .input("Email", sql.NVarChar(150), Email || null)
            .input("Address", sql.NVarChar(500), Address || null)
            .input("City", sql.NVarChar(100), City || null)
            .input("District", sql.NVarChar(100), District || null)
            .input("BIN", sql.NVarChar(50), BIN || null)
            .input("TIN", sql.NVarChar(50), TIN || null)
            .input("CreditLimit", sql.Decimal(18, 2), creditLimit)
            .input("OpeningBalance", sql.Decimal(18, 2), openingBalance)
            .input("OpeningBalanceType", sql.Char(1), balanceType)
            .input("CreatedBy", sql.Int, req.user.userId)
            .query(`
                INSERT INTO dbo.Customers (
                    CompanyID,
                    BranchID,
                    CustomerCategoryID,
                    CustomerCode,
                    CustomerName,
                    ContactPerson,
                    Phone,
                    Mobile,
                    Email,
                    Address,
                    City,
                    District,
                    BIN,
                    TIN,
                    CreditLimit,
                    OpeningBalance,
                    OpeningBalanceType,
                    CreatedBy
                )
                OUTPUT INSERTED.CustomerID, INSERTED.CustomerCode,
                       INSERTED.CustomerName
                VALUES (
                    @CompanyID,
                    @BranchID,
                    @CustomerCategoryID,
                    @CustomerCode,
                    @CustomerName,
                    @ContactPerson,
                    @Phone,
                    @Mobile,
                    @Email,
                    @Address,
                    @City,
                    @District,
                    @BIN,
                    @TIN,
                    @CreditLimit,
                    @OpeningBalance,
                    @OpeningBalanceType,
                    @CreatedBy
                );
            `);

        return res.status(201).json({
            success: true,
            message: "Customer created successfully.",
            data: result.recordset[0]
        });

    } catch (error) {
        // SQL Server error 2601/2627 means a duplicate unique key.
        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                success: false,
                message: "This customer code already exists in your company."
            });
        }

        console.error("Create Customer API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create customer."
        });
    }
});

router.put("/:id", async (req, res) => {
    try {
        const companyID = Number(req.user.companyId);
        const customerID = Number(req.params.id);

        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        const branchID =
            req.user.branchId == null
                ? null
                : Number(req.user.branchId);

        if (
            !Number.isSafeInteger(companyID) ||
            companyID <= 0 ||
            !Number.isSafeInteger(customerID) ||
            customerID <= 0 ||
            (
                !isSuperAdmin &&
                (!Number.isSafeInteger(branchID) || branchID <= 0)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer, company, or branch."
            });
        }

        const {
            CustomerCode,
            CustomerName,
            CustomerCategoryID,
            ContactPerson,
            Phone,
            Mobile,
            Email,
            Address,
            City,
            District,
            BIN,
            TIN,
            CreditLimit,
            OpeningBalance,
            OpeningBalanceType
        } = req.body;

        if (
            typeof CustomerCode !== "string" ||
            !CustomerCode.trim() ||
            CustomerCode.trim().length > 30 ||
            typeof CustomerName !== "string" ||
            !CustomerName.trim() ||
            CustomerName.trim().length > 200
        ) {
            return res.status(400).json({
                success: false,
                message: "Customer Code and Customer Name are required."
            });
        }

        const textFields = [
            ["ContactPerson", ContactPerson, 150],
            ["Phone", Phone, 30],
            ["Mobile", Mobile, 30],
            ["Email", Email, 150],
            ["Address", Address, 500],
            ["City", City, 100],
            ["District", District, 100],
            ["BIN", BIN, 50],
            ["TIN", TIN, 50]
        ];

        for (const [field, value, maxLength] of textFields) {
            if (
                value != null &&
                (typeof value !== "string" || value.length > maxLength)
            ) {
                return res.status(400).json({
                    success: false,
                    message: `Invalid ${field}.`
                });
            }
        }

        const categoryID =
            CustomerCategoryID == null || CustomerCategoryID === ""
                ? null
                : Number(CustomerCategoryID);

        if (
            categoryID !== null &&
            (!Number.isSafeInteger(categoryID) || categoryID <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer category."
            });
        }

        const creditLimit = Number(CreditLimit ?? 0);
        const openingBalance = Number(OpeningBalance ?? 0);
        const balanceType = OpeningBalanceType || "D";

        if (!Number.isFinite(creditLimit) || creditLimit < 0) {
            return res.status(400).json({
                success: false,
                message: "Credit Limit must be zero or greater."
            });
        }

        if (!Number.isFinite(openingBalance)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Opening Balance."
            });
        }

        if (!["D", "C"].includes(balanceType)) {
            return res.status(400).json({
                success: false,
                message: "Opening Balance Type must be D or C."
            });
        }

        const pool = await poolPromise;

        if (categoryID !== null) {
            const categoryResult = await pool.request()
                .input("CategoryID", sql.Int, categoryID)
                .input("CompanyID", sql.Int, companyID)
                .query(`
                    SELECT CustomerCategoryID
                    FROM dbo.CustomerCategories
                    WHERE CustomerCategoryID = @CategoryID
                      AND CompanyID = @CompanyID
                      AND IsActive = 1;
                `);

            if (categoryResult.recordset.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "The selected customer category is invalid."
                });
            }
        }

        const request = pool.request()
            .input("CustomerID", sql.Int, customerID)
            .input("CompanyID", sql.Int, companyID)
            .input("BranchID", sql.Int, branchID)
            .input("IsSuperAdmin", sql.Bit, isSuperAdmin)
            .input("CustomerCategoryID", sql.Int, categoryID)
            .input("CustomerCode", sql.NVarChar(30), CustomerCode.trim())
            .input("CustomerName", sql.NVarChar(200), CustomerName.trim())
            .input("ContactPerson", sql.NVarChar(150), ContactPerson?.trim() || null)
            .input("Phone", sql.NVarChar(30), Phone?.trim() || null)
            .input("Mobile", sql.NVarChar(30), Mobile?.trim() || null)
            .input("Email", sql.NVarChar(150), Email?.trim() || null)
            .input("Address", sql.NVarChar(500), Address?.trim() || null)
            .input("City", sql.NVarChar(100), City?.trim() || null)
            .input("District", sql.NVarChar(100), District?.trim() || null)
            .input("BIN", sql.NVarChar(50), BIN?.trim() || null)
            .input("TIN", sql.NVarChar(50), TIN?.trim() || null)
            .input("CreditLimit", sql.Decimal(18, 2), creditLimit)
            .input("OpeningBalance", sql.Decimal(18, 2), openingBalance)
            .input("OpeningBalanceType", sql.Char(1), balanceType);

        const result = await request.query(`
            UPDATE dbo.Customers
            SET
                CustomerCategoryID = @CustomerCategoryID,
                CustomerCode = @CustomerCode,
                CustomerName = @CustomerName,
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
            OUTPUT
                INSERTED.CustomerID,
                INSERTED.CustomerCode,
                INSERTED.CustomerName,
                INSERTED.CustomerCategoryID
            WHERE CustomerID = @CustomerID
              AND CompanyID = @CompanyID
              AND (
                  @IsSuperAdmin = 1
                  OR BranchID = @BranchID
                  OR BranchID IS NULL
              )
              AND IsActive = 1;
        `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Customer not found or you do not have access."
            });
        }

        return res.json({
            success: true,
            message: "Customer updated successfully.",
            data: result.recordset[0]
        });

    } catch (error) {
        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                success: false,
                message: "This customer code already exists in your company."
            });
        }

        console.error("Update Customer API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update customer."
        });
    }
});

module.exports = router;