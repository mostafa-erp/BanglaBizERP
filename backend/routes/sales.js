const express = require("express");
const { randomUUID } = require("crypto");
const router = express.Router();

const { sql, poolPromise } = require("../db");


/* ===============================
   GET ACTIVE CUSTOMERS
   Read-only: company/branch-authorized customers
================================ */
router.get("/customers", async (req, res) => {
    try {
        const companyID = Number(req.user.companyId);

        const branchID =
            req.user.branchId == null
                ? null
                : Number(req.user.branchId);

        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        // Fail closed if the user's access scope is invalid.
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
                    CustomerID,
                    CustomerCode,
                    CustomerName,
                    Phone,
                    Mobile,
                    CreditLimit
                FROM dbo.Customers
                WHERE CompanyID = @CompanyID
                  AND (@IsSuperAdmin = 1 OR BranchID = @BranchID)
                  AND IsActive = 1
                ORDER BY CustomerName
            `);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error("Customers API Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load authorized customers."
        });
    }
});


/* ===============================
   GET ACTIVE WAREHOUSES
   Read-only: company/branch-authorized warehouses
================================ */
router.get("/warehouses", async (req, res) => {
    try {
        const companyID = Number(req.user.companyId);

        const branchID =
            req.user.branchId == null
                ? null
                : Number(req.user.branchId);

        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        // Fail closed if the access scope is invalid.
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
                    WarehouseID,
                    CompanyID,
                    BranchID,
                    WarehouseCode,
                    WarehouseName,
                    Address,
                    IsDefault
                FROM dbo.Warehouses
                WHERE CompanyID = @CompanyID
                  AND (@IsSuperAdmin = 1 OR BranchID = @BranchID)
                  AND IsActive = 1
                ORDER BY IsDefault DESC, WarehouseName
            `);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error("Warehouses API Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load authorized warehouses."
        });
    }
});


// ===============================
// GET ACTIVE PRODUCTS
// ===============================

router.get("/products", async (req, res) => {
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
                    ProductID,
                    ProductCode,
                    ProductName,
                    UnitID,
                    PurchasePrice,
                    SalePrice
                FROM dbo.Products
                WHERE CompanyID = @CompanyID
                  AND IsActive = 1
                ORDER BY ProductName
            `);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error("Products API Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load products."
        });
    }
});


/* ===============================
   GET AVAILABLE BATCHES BY PRODUCT AND AUTHORIZED WAREHOUSE
   Read-only: company/branch-scoped stock
================================ */
router.get("/batches", async (req, res) => {
    try {
        const productID = Number(req.query.productID);
        const warehouseID = Number(req.query.warehouseID);

        const unitID =
            req.query.unitID == null || req.query.unitID === ""
                ? null
                : Number(req.query.unitID);

        if (
            !Number.isSafeInteger(productID) ||
            productID <= 0 ||
            !Number.isSafeInteger(warehouseID) ||
            warehouseID <= 0 ||
            (
                unitID !== null &&
                (!Number.isSafeInteger(unitID) || unitID <= 0)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid productID and warehouseID are required; unitID must be positive when supplied."
            });
        }

        const companyID = Number(req.user.companyId);

        const branchID =
            req.user.branchId == null
                ? null
                : Number(req.user.branchId);

        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        // Fail closed if the user's access scope is invalid.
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

        // Confirm that this warehouse is within the user's access scope.
        const warehouseResult = await pool.request()
            .input("WarehouseID", sql.Int, warehouseID)
            .input("CompanyID", sql.Int, companyID)
            .input("BranchID", sql.Int, branchID)
            .input("IsSuperAdmin", sql.Bit, isSuperAdmin)
            .query(`
                SELECT WarehouseID
                FROM dbo.Warehouses
                WHERE WarehouseID = @WarehouseID
                  AND CompanyID = @CompanyID
                  AND (@IsSuperAdmin = 1 OR BranchID = @BranchID)
                  AND IsActive = 1
            `);

        if (warehouseResult.recordset.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Authorized warehouse not found."
            });
        }

        // Query stock only after warehouse authorization succeeds.
        const result = await pool.request()
            .input("ProductID", sql.Int, productID)
            .input("WarehouseID", sql.Int, warehouseID)
            .input("UnitID", sql.Int, unitID)
            .query(`
                SELECT
                    StockID,
                    ProductID,
                    WarehouseID,
                    UnitID,
                    BatchNo,
                    SerialNo,
                    ExpiryDate,
                    QuantityOnHand
                FROM dbo.Stock
                WHERE ProductID = @ProductID
                  AND WarehouseID = @WarehouseID
                  AND (@UnitID IS NULL OR UnitID = @UnitID)
                  AND QuantityOnHand > 0
                ORDER BY ExpiryDate, BatchNo
            `);

        res.json({
            success: true,
            data: result.recordset
        });

    } catch (error) {
        console.error("Batches API Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load authorized stock batches."
        });
    }
});

/* ===============================
   GET SALES HISTORY
   Read-only: list authorized posted invoices
================================ */
router.get("/history", async (req, res) => {
    try {
        const companyID = Number(req.user.companyId);
        const branchID =
            req.user.branchId == null
                ? null
                : Number(req.user.branchId);

        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        // Fail closed if the token has invalid company/branch scope.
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
                SELECT TOP (200)
                    SalesID,
                    InvoiceNo,
                    SalesDate,
                    CustomerID,
                    CustomerName,
                    SalesType,
                    PaymentMethod,
                    SubTotal,
                    DiscountAmount,
                    TaxAmount,
                    OtherCharge,
                    NetAmount,
                    PaidAmount,
                    DueAmount,
                    CreatedDate
                FROM dbo.SalesEntry
                WHERE CompanyID = @CompanyID
                  AND (@IsSuperAdmin = 1 OR BranchID = @BranchID)
                  AND IsPosted = 1
                  AND IsCancelled = 0
                ORDER BY SalesID DESC
            `);

        res.json({
            success: true,
            data: result.recordset
        });
    } catch (error) {
        console.error("Sales History API Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load sales history."
        });
    }
});


/* ===============================
   GET ONE SAVED SALES INVOICE
   Read-only: company/branch-authorized header + item details
================================ */
router.get("/:salesID", async (req, res) => {
    try {
        const salesID = Number(req.params.salesID);

        if (!Number.isSafeInteger(salesID) || salesID <= 0) {
            return res.status(400).json({
                success: false,
                message: "A valid SalesID is required."
            });
        }

        const companyID = Number(req.user.companyId);
        const branchID =
            req.user.branchId == null
                ? null
                : Number(req.user.branchId);

        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        // Fail closed when the user's access scope is invalid.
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

        const headerResult = await pool.request()
            .input("SalesID", sql.BigInt, salesID)
            .input("CompanyID", sql.Int, companyID)
            .input("BranchID", sql.Int, branchID)
            .input("IsSuperAdmin", sql.Bit, isSuperAdmin)
            .query(`
                SELECT
                    SalesID,
                    CompanyID,
                    BranchID,
                    WarehouseID,
                    InvoiceNo,
                    SalesDate,
                    CustomerID,
                    CustomerName,
                    SalesType,
                    PaymentMethod,
                    SubTotal,
                    DiscountAmount,
                    TaxAmount,
                    OtherCharge,
                    NetAmount,
                    PaidAmount,
                    DueAmount,
                    Remarks,
                    CreatedDate,
                    IsPosted,
                    IsCancelled
                FROM dbo.SalesEntry
                WHERE SalesID = @SalesID
                  AND CompanyID = @CompanyID
                  AND (@IsSuperAdmin = 1 OR BranchID = @BranchID)
                  AND IsPosted = 1
                  AND IsCancelled = 0
            `);

        // Return the same response for missing and unauthorized invoices.
        if (headerResult.recordset.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Posted invoice not found."
            });
        }

        const detailsResult = await pool.request()
            .input("SalesID", sql.BigInt, salesID)
            .input("CompanyID", sql.Int, companyID)
            .input("BranchID", sql.Int, branchID)
            .input("IsSuperAdmin", sql.Bit, isSuperAdmin)
            .query(`
                SELECT
                    D.SalesDetailID,
                    D.SalesID,
                    D.ProductID,
                    P.ProductCode,
                    P.ProductName,
                    D.UnitID,
                    U.UnitCode,
                    U.UnitName,
                    D.BatchNo,
                    D.SerialNo,
                    D.ExpiryDate,
                    D.Quantity,
                    D.FreeQuantity,
                    D.UnitPrice,
                    D.DiscountPercent,
                    D.DiscountAmount,
                    D.TaxPercent,
                    D.TaxAmount,
                    D.TotalAmount,
                    D.Remarks
                FROM dbo.SalesEntryDetail AS D
                INNER JOIN dbo.SalesEntry AS H
                    ON H.SalesID = D.SalesID
                LEFT JOIN dbo.Products AS P
                    ON P.ProductID = D.ProductID
                LEFT JOIN dbo.Units AS U
                    ON U.UnitID = D.UnitID
                WHERE D.SalesID = @SalesID
                  AND H.CompanyID = @CompanyID
                  AND (@IsSuperAdmin = 1 OR H.BranchID = @BranchID)
                  AND H.IsPosted = 1
                  AND H.IsCancelled = 0
                ORDER BY D.SalesDetailID
            `);

        res.json({
            success: true,
            data: {
                ...headerResult.recordset[0],
                details: detailsResult.recordset
            }
        });
    } catch (error) {
        console.error("Saved Invoice API Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load the saved invoice."
        });
    }
});

// ===============================
// CREATE AND POST SALES
// ===============================
router.post("/", async (req, res) => {

    const {
        warehouseID,
        salesDate,
        customerID,
        customerName,
        salesType,
        paymentMethod,
        subTotal,
        discountAmount,
        taxAmount,
        otherCharge,
        netAmount,
        paidAmount,
        dueAmount,
        remarks,
        details
    } = req.body || {};

    const userID = req.user.userId;

    let transaction = null;

    try {

        if (!warehouseID) {
            return res.status(400).json({
                success: false,
                message: "WarehouseID is required."
            });
        }


        if (!salesDate) {
            return res.status(400).json({
                success: false,
                message: "SalesDate is required."
            });
        }


        if (!Array.isArray(details) || details.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one sales item is required."
            });
        }

        const pool = await poolPromise;
                // Verify that the selected warehouse belongs to the user's company.
        const tokenCompanyID = req.user.companyId;
        const isSuperAdmin =
            String(req.user.role).toLowerCase() === "super admin";

        const warehouseResult = await pool.request()
            .input("WarehouseID", sql.Int, warehouseID)
            .input("CompanyID", sql.Int, tokenCompanyID)
            .input("UserBranchID", sql.Int, req.user.branchId || null)
            .input("IsSuperAdmin", sql.Bit, isSuperAdmin)
            .query(`
                SELECT WarehouseID, CompanyID, BranchID
                FROM dbo.Warehouses
                WHERE WarehouseID = @WarehouseID
                  AND CompanyID = @CompanyID
                  AND IsActive = 1
                  AND (
                      @IsSuperAdmin = 1
                      OR BranchID = @UserBranchID
                  )
            `);

        if (warehouseResult.recordset.length === 0) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to use this warehouse."
            });
        }


        const companyID = tokenCompanyID;
        const branchID = warehouseResult.recordset[0].BranchID;

        // Validate customer access before starting the sale transaction.
        let validatedCustomerName = null;

        if (customerID !== undefined && customerID !== null && customerID !== "") {
            const parsedCustomerID = Number(customerID);

            if (!Number.isSafeInteger(parsedCustomerID) || parsedCustomerID <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid customer ID."
                });
            }

            const customerResult = await pool.request()
                .input("CustomerID", sql.Int, parsedCustomerID)
                .input("CompanyID", sql.Int, companyID)
                .input("UserBranchID", sql.Int, req.user.branchId || null)
                .input("IsSuperAdmin", sql.Bit, isSuperAdmin)
                .query(`
                    SELECT CustomerID, CustomerName
                    FROM dbo.Customers
                    WHERE CustomerID = @CustomerID
                      AND CompanyID = @CompanyID
                      AND IsActive = 1
                      AND (
                          @IsSuperAdmin = 1
                          OR BranchID IS NULL
                          OR BranchID = @UserBranchID
                      )
                `);

            if (customerResult.recordset.length === 0) {
                return res.status(403).json({
                    success: false,
                    message: "You are not authorized to use this customer."
                });
            }

            validatedCustomerName = customerResult.recordset[0].CustomerName;
        }

        const invoiceNo = "INV-" + randomUUID();

        transaction = new sql.Transaction(pool);

        await transaction.begin();

        // ===============================
        // INSERT SALES HEADER
        // ===============================

        const headerRequest = new sql.Request(transaction);

        const headerResult = await headerRequest

            .input("CompanyID", sql.Int, companyID)
            .input("BranchID", sql.Int, branchID)
            .input("WarehouseID", sql.Int, warehouseID)
            .input("InvoiceNo", sql.NVarChar(50), invoiceNo)
            .input("SalesDate", sql.Date, salesDate)
            .input("CustomerID", sql.Int, customerID ? Number(customerID) : null)
            .input("CustomerName", sql.NVarChar(200), validatedCustomerName)
            .input("SalesType", sql.NVarChar(50), salesType || "CASH")
            .input("PaymentMethod", sql.NVarChar(50), paymentMethod || "CASH")
            .input("SubTotal", sql.Decimal(18, 2), subTotal || 0)
            .input("DiscountAmount", sql.Decimal(18, 2), discountAmount || 0)
            .input("TaxAmount", sql.Decimal(18, 2), taxAmount || 0)
            .input("OtherCharge", sql.Decimal(18, 2), otherCharge || 0)
            .input("NetAmount", sql.Decimal(18, 2), netAmount || 0)
            .input("PaidAmount", sql.Decimal(18, 2), paidAmount || 0)
            .input("DueAmount", sql.Decimal(18, 2), dueAmount || 0)
            .input("Remarks", sql.NVarChar(1000), remarks || null)
            .input("CreatedBy", sql.Int, userID)

            .query(`
                INSERT INTO dbo.SalesEntry
                (
                    CompanyID,
                    BranchID,
                    WarehouseID,
                    InvoiceNo,
                    SalesDate,
                    CustomerID,
                    CustomerName,
                    SalesType,
                    PaymentMethod,
                    SubTotal,
                    DiscountAmount,
                    TaxAmount,
                    OtherCharge,
                    NetAmount,
                    PaidAmount,
                    DueAmount,
                    Remarks,
                    CreatedBy,
                    CreatedDate,
                    IsPosted,
                    IsCancelled
                )
                OUTPUT INSERTED.SalesID
                VALUES
                (
                    @CompanyID,
                    @BranchID,
                    @WarehouseID,
                    @InvoiceNo,
                    @SalesDate,
                    @CustomerID,
                    @CustomerName,
                    @SalesType,
                    @PaymentMethod,
                    @SubTotal,
                    @DiscountAmount,
                    @TaxAmount,
                    @OtherCharge,
                    @NetAmount,
                    @PaidAmount,
                    @DueAmount,
                    @Remarks,
                    @CreatedBy,
                    GETDATE(),
                    0,
                    0
                )
            `);

        const salesID = headerResult.recordset[0].SalesID;


        // ===============================
        // INSERT SALES DETAILS
        // ===============================

        for (const item of details) {

            const detailRequest = new sql.Request(transaction);

            await detailRequest

                .input("SalesID", sql.BigInt, salesID)
                .input("ProductID", sql.Int, item.productID)
                .input("UnitID", sql.Int, item.unitID)
                .input("BatchNo", sql.NVarChar(100), item.batchNo || null)
                .input("SerialNo", sql.NVarChar(100), item.serialNo || null)
                .input("ExpiryDate", sql.Date, item.expiryDate || null)
                .input("Quantity", sql.Decimal(18, 4), item.quantity)
                .input("FreeQuantity", sql.Decimal(18, 4), item.freeQuantity || 0)
                .input("UnitPrice", sql.Decimal(18, 4), item.unitPrice)
                .input("DiscountPercent", sql.Decimal(18, 4), item.discountPercent || 0)
                .input("DiscountAmount", sql.Decimal(18, 4), item.discountAmount || 0)
                .input("TaxPercent", sql.Decimal(18, 4), item.taxPercent || 0)
                .input("TaxAmount", sql.Decimal(18, 4), item.taxAmount || 0)
                .input("CostPrice", sql.Decimal(18, 4), item.costPrice || 0)
                .input("TotalAmount", sql.Decimal(18, 4), item.totalAmount)
                .input("Remarks", sql.NVarChar(1000), item.remarks || null)

                .query(`
                    INSERT INTO dbo.SalesEntryDetail
                    (
                        SalesID,
                        ProductID,
                        UnitID,
                        BatchNo,
                        SerialNo,
                        ExpiryDate,
                        Quantity,
                        FreeQuantity,
                        UnitPrice,
                        DiscountPercent,
                        DiscountAmount,
                        TaxPercent,
                        TaxAmount,
                        CostPrice,
                        TotalAmount,
                        Remarks
                    )
                    VALUES
                    (
                        @SalesID,
                        @ProductID,
                        @UnitID,
                        @BatchNo,
                        @SerialNo,
                        @ExpiryDate,
                        @Quantity,
                        @FreeQuantity,
                        @UnitPrice,
                        @DiscountPercent,
                        @DiscountAmount,
                        @TaxPercent,
                        @TaxAmount,
                        @CostPrice,
                        @TotalAmount,
                        @Remarks
                    )
                `);
        }


        // ===============================
        // POST SALE
        // ===============================

        const postRequest = new sql.Request(transaction);

        const postResult = await postRequest
            .input("SalesID", sql.BigInt, salesID)
            .input("UserID", sql.Int, userID)
            .execute("dbo.sp_PostSale");


        await transaction.commit();

        const result = postResult.recordset?.[0];

        res.status(201).json({
            success: true,
            salesID: salesID,
            invoiceNo: invoiceNo,
            stockTransactionID: result?.StockTransactionID || null,
            message: result?.Message || "Sales posted successfully."
        });

    } catch (error) {

        if (transaction) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("Rollback error:", rollbackError);
            }
        }


        console.error("Sales API Error:", error);

        const sqlErrorNumber =
            error.number ||
            error.originalError?.info?.number;

        if (sqlErrorNumber === 2601 || sqlErrorNumber === 2627) {
            return res.status(409).json({
                success: false,
                message: "Duplicate invoice number detected. Please retry the sale."
            });
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to save sales invoice."
        });

    }
});


// ===============================
// EXPORT ROUTER
// ===============================

module.exports = router;