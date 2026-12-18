
const express = require("express");
const { randomUUID } = require("crypto");
const { sql, poolPromise } = require("../db");

const router = express.Router();

function getUserScope(req) {
    const companyID = Number(req.user?.companyId);
    const role = String(req.user?.role || "").toLowerCase();
    const isSuperAdmin = role === "super admin";

    const branchID = req.user?.branchId == null
        ? null
        : Number(req.user.branchId);

    if (!Number.isSafeInteger(companyID) || companyID <= 0) {
        return null;
    }

    if (
        !isSuperAdmin &&
        (!Number.isSafeInteger(branchID) || branchID <= 0)
    ) {
        return null;
    }

    return { companyID, branchID, isSuperAdmin };
}

function validId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toCents(value) {
    return Math.round(roundMoney(value) * 100);
}

function fromCents(value) {
    return value / 100;
}

function validDate(value, required = false) {
    if (value == null || String(value).trim() === "") {
        return required ? null : null;
    }

    const text = String(value).trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
        return null;
    }

    const date = new Date(`${text}T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== text
    ) {
        return null;
    }

    return text;
}

function optionalText(value, maxLength, fieldName) {
    const text = String(value ?? "").trim();

    if (text.length > maxLength) {
        return { error: `${fieldName} cannot exceed ${maxLength} characters.` };
    }

    return { value: text || null };
}

function validNumber(value, fieldName, min, max) {
    if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
    ) {
        return { error: `${fieldName} is required.` };
    }

    const number = Number(value);

    if (
        !Number.isFinite(number) ||
        number < min ||
        number > max
    ) {
        return {
            error: `${fieldName} must be between ${min} and ${max}.`
        };
    }

    return { value: number };
 }

 function validateDraftBody(body) {
     if (!body || typeof body !== "object" || Array.isArray(body)) {
        return { error: "A valid purchase request is required." };
     }

     const supplierID = validId(body.SupplierID);
     const warehouseID = validId(body.WarehouseID);

     if (!supplierID || !warehouseID) {
        return { error: "A valid supplier and warehouse are required." };
     }

     const purchaseDate = validDate(body.PurchaseDate, true);

     if (!purchaseDate) {
        return { error: "A valid Purchase Date in YYYY-MM-DD format is required." };
     }

     const invoiceDate = body.InvoiceDate == null ||
         String(body.InvoiceDate).trim() === ""
         ? null
         : validDate(body.InvoiceDate);

      if (
        body.InvoiceDate != null &&
        String(body.InvoiceDate).trim() !== "" &&
        !invoiceDate
     ) {
         return { error: "Invoice Date must be a valid YYYY-MM-DD date." };
       }

     // Supplier Invoice Date cannot be later than today.
      if (invoiceDate) {
       const today = new Date();
       const todayDate = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
       ].join("-");

     if (invoiceDate > todayDate) {
        return {
                error: "Supplier Invoice Date cannot be later than today."
              };
        }
   }

     if (invoiceDate) {
        const today = new Date();
        const todayDate = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
       ].join("-");

     if (invoiceDate > todayDate) {
        return { error: "Supplier Invoice Date cannot be later than today." };
       }
     }

     if (
        !Array.isArray(body.Details) ||
        body.Details.length === 0 ||
        body.Details.length > 100
     ) {
        return {
            error: "Add between 1 and 100 purchase lines."
        };
     }

     const invoiceNoResult = optionalText(body.InvoiceNo, 100, "Invoice Number");
     if (invoiceNoResult.error) return invoiceNoResult;

     const remarksResult = optionalText(body.Remarks, 500, "Remarks");
     if (remarksResult.error) return remarksResult;

     const overallDiscountResult = validNumber(
        body.OverallDiscountAmount ?? 0,
        "Overall Discount",
        0,
        999999999999
      );

     if (overallDiscountResult.error) return overallDiscountResult;

     const details = [];

     for (let i = 0; i < body.Details.length; i++) {
        const item = body.Details[i];
        const lineNumber = i + 1;

        if (!item || typeof item !== "object" || Array.isArray(item)) {
            return { error: `Purchase line ${lineNumber} is invalid.` };
        }

        const productID = validId(item.ProductID);
        const unitID = validId(item.UnitID);

        if (!productID || !unitID) {
            return {
                error: `Purchase line ${lineNumber} requires a valid product and unit.`
            };
        }

        const quantityResult = validNumber(
            item.Quantity,
            `Quantity on line ${lineNumber}`,
            0.001,
            999999999
        );
        if (quantityResult.error) return quantityResult;

        const freeQuantityResult = validNumber(
            item.FreeQuantity ?? 0,
            `Free Quantity on line ${lineNumber}`,
            0,
            999999999
        );
        if (freeQuantityResult.error) return freeQuantityResult;

        const unitPriceResult = validNumber(
            item.UnitPrice,
            `Unit Price on line ${lineNumber}`,
            0,
            999999999999
        );
        if (unitPriceResult.error) return unitPriceResult;

        const lineDiscountResult = validNumber(
            item.DiscountAmount ?? 0,
            `Line Discount on line ${lineNumber}`,
            0,
            999999999999
        );
        if (lineDiscountResult.error) return lineDiscountResult;

        const batchResult = optionalText(item.BatchNo, 100, "Batch Number");
        if (batchResult.error) return batchResult;

        const serialResult = optionalText(item.SerialNo, 100, "Serial Number");
        if (serialResult.error) return serialResult;

        const lineRemarksResult = optionalText(
            item.Remarks,
            300,
            `Remarks on line ${lineNumber}`
        );
        if (lineRemarksResult.error) return lineRemarksResult;

        const expiryDate = item.ExpiryDate == null ||
            String(item.ExpiryDate).trim() === ""
            ? null
            : validDate(item.ExpiryDate);

        if (
            item.ExpiryDate != null &&
            String(item.ExpiryDate).trim() !== "" &&
            !expiryDate
        ) {
            return {
                error: `Expiry Date on line ${lineNumber} is invalid.`
            };
        }

        const grossCents = toCents(
            quantityResult.value * unitPriceResult.value
        );
        const lineDiscountCents = toCents(lineDiscountResult.value);

        if (lineDiscountCents > grossCents) {
            return {
                error: `Line discount cannot exceed the line amount on line ${lineNumber}.`
            };
        }

        details.push({
            ProductID: productID,
            UnitID: unitID,
            Quantity: quantityResult.value,
            FreeQuantity: freeQuantityResult.value,
            UnitPrice: unitPriceResult.value,
            BatchNo: batchResult.value,
            SerialNo: serialResult.value,
            ExpiryDate: expiryDate,
            Remarks: lineRemarksResult.value,
            GrossCents: grossCents,
            LineDiscountCents: lineDiscountCents,
            VatRate: null,
            OverallDiscountCents: 0,
            TaxCents: 0
        });
     }

     return {
        data: {
            SupplierID: supplierID,
            WarehouseID: warehouseID,
            PurchaseDate: purchaseDate,
            InvoiceNo: invoiceNoResult.value,
            InvoiceDate: invoiceDate,
            Remarks: remarksResult.value,
            OverallDiscountCents: toCents(overallDiscountResult.value),
            Details: details
        }
     };
 }

 // GET /api/purchase/lookups
 // Return only records authorized for this company and branch.
 router.get("/lookups", async (req, res) => {
    const scope = getUserScope(req);

    if (!scope) {
        return res.status(403).json({
            success: false,
            message: "Your company or branch access is not configured."
        });
    }

    try {
        const pool = await poolPromise;

        const [suppliers, warehouses, products, units] = await Promise.all([
            pool.request()
                .input("CompanyID", sql.Int, scope.companyID)
                .input("BranchID", sql.Int, scope.branchID)
                .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
                .query(`
                    SELECT SupplierID, SupplierCode, SupplierName
                    FROM dbo.Suppliers
                    WHERE CompanyID = @CompanyID
                      AND IsActive = 1
                      AND (
                          @IsSuperAdmin = 1
                          OR BranchID = @BranchID
                          OR BranchID IS NULL
                      )
                    ORDER BY SupplierName;
                `),

            pool.request()
                .input("CompanyID", sql.Int, scope.companyID)
                .input("BranchID", sql.Int, scope.branchID)
                .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
                .query(`
                    SELECT WarehouseID, WarehouseCode, WarehouseName, IsDefault
                    FROM dbo.Warehouses
                    WHERE CompanyID = @CompanyID
                      AND IsActive = 1
                      AND (
                          @IsSuperAdmin = 1
                          OR BranchID = @BranchID
                      )
                    ORDER BY IsDefault DESC, WarehouseName;
                `),

            pool.request()
                .input("CompanyID", sql.Int, scope.companyID)
                .query(`
                    SELECT
                        ProductID,
                        ProductCode,
                        ProductName,
                        UnitID,
                        PurchasePrice,
                        VATRate
                    FROM dbo.Products
                    WHERE CompanyID = @CompanyID
                      AND IsActive = 1
                      AND IsPurchaseable = 1
                      AND IsService = 0
                    ORDER BY ProductName;
                `),

            pool.request()
                .input("CompanyID", sql.Int, scope.companyID)
                .query(`
                    SELECT UnitID, UnitCode, UnitName, DecimalPlaces
                    FROM dbo.Units
                    WHERE CompanyID = @CompanyID
                      AND IsActive = 1
                    ORDER BY UnitName, UnitID;
                `)
        ]);

        return res.json({
            success: true,
            data: {
                suppliers: suppliers.recordset,
                warehouses: warehouses.recordset,
                products: products.recordset,
                units: units.recordset
            }
        });
    } catch (error) {
        console.error("Purchase lookups error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load authorized purchase options."
        });
    }
 });

 /*
 * GET /api/purchase/drafts/:id
 * Read one authorized draft and its detail lines.
 * Read-only: does not modify drafts, stock, or accounting.
 */
router.get("/drafts/:id", async (req, res) => {
    const scope = getUserScope(req);

    if (!scope) {
        return res.status(403).json({
            success: false,
            message: "Your company or branch access is not configured."
        });
    }

    const draftID = Number(req.params.id);

    if (!Number.isSafeInteger(draftID) || draftID <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid purchase draft ID."
        });
    }

    try {
        const pool = await poolPromise;

        const result = await pool.request()
            .input("PurchaseDraftID", sql.BigInt, draftID)
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .query(`
                SELECT
                    D.PurchaseDraftID,
                    D.DraftNo,
                    D.CompanyID,
                    D.BranchID,
                    D.PurchaseDate,
                    D.SupplierID,
                    S.SupplierName,
                    D.WarehouseID,
                    W.WarehouseName,
                    D.InvoiceNo,
                    D.InvoiceDate,
                    D.PurchaseType,
                    D.PaymentStatus,
                    D.SubTotal,
                    D.DiscountAmount,
                    D.OverallDiscountAmount,
                    D.TaxAmount,
                    D.OtherCharge,
                    D.NetAmount,
                    D.PaidAmount,
                    D.Remarks,
                    D.Status,
                    D.CreatedBy,
                    D.CreatedDate,
                    D.ModifiedBy,
                    D.ModifiedDate,
                    D.PostedPurchaseID,
                    D.InvoiceTaxScope,
                    D.InvoiceTaxEntryMethod,
                    D.InvoiceTaxRate,
                    D.InvoiceTaxAmount
                FROM dbo.PurchaseDrafts AS D
                INNER JOIN dbo.Suppliers AS S
                    ON S.SupplierID = D.SupplierID
                   AND S.CompanyID = D.CompanyID
                INNER JOIN dbo.Warehouses AS W
                    ON W.WarehouseID = D.WarehouseID
                   AND W.CompanyID = D.CompanyID
                WHERE
                    D.PurchaseDraftID = @PurchaseDraftID
                    AND D.CompanyID = @CompanyID
                    AND (
                        @IsSuperAdmin = 1
                        OR D.BranchID = @BranchID
                    )
                    AND D.Status = N'Draft'
                    AND D.PostedPurchaseID IS NULL;

                SELECT
                    DD.PurchaseDraftDetailID,
                    DD.PurchaseDraftID,
                    DD.ProductID,
                    P.ProductCode,
                    P.ProductName,
                    DD.UnitID,
                    U.UnitName,
                    DD.BatchNo,
                    DD.SerialNo,
                    DD.ExpiryDate,
                    DD.Quantity,
                    DD.FreeQuantity,
                    DD.UnitPrice,
                    DD.DiscountAmount,
                    DD.TaxRate,
                    DD.TaxAmount,
                    DD.LineTotal,
                    DD.TaxEntryMethod,
                    DD.Remarks
                FROM dbo.PurchaseDraftDetails AS DD
                INNER JOIN dbo.PurchaseDrafts AS D
                    ON D.PurchaseDraftID = DD.PurchaseDraftID
                INNER JOIN dbo.Products AS P
                    ON P.ProductID = DD.ProductID
                   AND P.CompanyID = D.CompanyID
                INNER JOIN dbo.Units AS U
                    ON U.UnitID = DD.UnitID
                   AND U.CompanyID = D.CompanyID
                WHERE
                    D.PurchaseDraftID = @PurchaseDraftID
                    AND D.CompanyID = @CompanyID
                    AND (
                        @IsSuperAdmin = 1
                        OR D.BranchID = @BranchID
                    )
                    AND D.Status = N'Draft'
                    AND D.PostedPurchaseID IS NULL
                ORDER BY DD.PurchaseDraftDetailID;
            `);

        const draft = result.recordsets[0]?.[0];

        if (!draft) {
            return res.status(404).json({
                success: false,
                message: "Purchase draft was not found or is not available for editing."
            });
        }

        return res.json({
            success: true,
            data: {
                ...draft,
                Details: result.recordsets[1] || []
            }
        });
    } catch (error) {
        console.error("Get purchase draft details API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve the authorized purchase draft."
        });
    }
});

/*
 * PUT /api/purchase/draft/:id
 * Update an existing editable purchase draft.
 * Does not post stock or accounting.
 */
router.put("/draft/:id", async (req, res) => {
    const scope = getUserScope(req);

    if (!scope) {
        return res.status(403).json({
            success: false,
            message: "Invalid company or branch access."
        });
    }

    const draftID = validId(req.params.id);
    const updatedBy = Number(req.user?.userId);

    if (!draftID) {
        return res.status(400).json({
            success: false,
            message: "A valid Purchase Draft ID is required."
        });
    }

    if (!Number.isSafeInteger(updatedBy) || updatedBy <= 0) {
        return res.status(401).json({
            success: false,
            message: "A valid authenticated user is required."
        });
    }

    const validation = validateDraftBody(req.body);

    if (validation.error) {
        return res.status(400).json({
            success: false,
            message: validation.error
        });
    }

    const draft = validation.data;

    let transaction;
    let transactionStarted = false;

    const fail = (statusCode, message) => {
        const error = new Error(message);
        error.statusCode = statusCode;
        throw error;
    };

    try {
        transaction = new sql.Transaction(await poolPromise);
        await transaction.begin();
        transactionStarted = true;

        // Lock and authorize the existing draft.
        const existingResult = await new sql.Request(transaction)
            .input("PurchaseDraftID", sql.BigInt, draftID)
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .query(`
                SELECT
                    PurchaseDraftID,
                    DraftNo,
                    Status,
                    PostedPurchaseID
                FROM dbo.PurchaseDrafts WITH (UPDLOCK, HOLDLOCK)
                WHERE PurchaseDraftID = @PurchaseDraftID
                  AND CompanyID = @CompanyID
                  AND (
                      @IsSuperAdmin = 1
                      OR BranchID = @BranchID
                  )
                  AND Status = N'Draft'
                  AND PostedPurchaseID IS NULL;
            `);

        const existingDraft = existingResult.recordset[0];

        if (!existingDraft) {
            fail(
                404,
                "Purchase draft was not found, is unauthorized, or is no longer editable."
            );
        }

        // Validate supplier within the authorized company and branch.
        const supplierResult = await new sql.Request(transaction)
            .input("SupplierID", sql.Int, draft.SupplierID)
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .query(`
                SELECT SupplierID
                FROM dbo.Suppliers
                WHERE SupplierID = @SupplierID
                  AND CompanyID = @CompanyID
                  AND IsActive = 1
                  AND (
                      @IsSuperAdmin = 1
                      OR BranchID = @BranchID
                      OR BranchID IS NULL
                  );
            `);

        if (supplierResult.recordset.length === 0) {
            fail(
                400,
                "The selected supplier is inactive, invalid, or not authorized."
            );
        }

        // Validate warehouse within the authorized company and branch.
        const warehouseResult = await new sql.Request(transaction)
            .input("WarehouseID", sql.Int, draft.WarehouseID)
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .query(`
                SELECT WarehouseID
                FROM dbo.Warehouses
                WHERE WarehouseID = @WarehouseID
                  AND CompanyID = @CompanyID
                  AND IsActive = 1
                  AND (
                      @IsSuperAdmin = 1
                      OR BranchID = @BranchID
                  );
            `);

        if (warehouseResult.recordset.length === 0) {
            fail(
                400,
                "The selected warehouse is inactive, invalid, or not authorized."
            );
        }

        // Validate every product and its configured active unit.
        for (let i = 0; i < draft.Details.length; i++) {
            const line = draft.Details[i];

            const itemResult = await new sql.Request(transaction)
                .input("ProductID", sql.Int, line.ProductID)
                .input("UnitID", sql.Int, line.UnitID)
                .input("CompanyID", sql.Int, scope.companyID)
                .query(`
                    SELECT
                        P.ProductID,
                        P.UnitID,
                        P.VATRate,
                        P.PurchasePrice,
                        U.DecimalPlaces
                    FROM dbo.Products AS P
                    INNER JOIN dbo.Units AS U
                        ON U.UnitID = @UnitID
                       AND U.CompanyID = @CompanyID
                       AND U.IsActive = 1
                    WHERE P.ProductID = @ProductID
                      AND P.CompanyID = @CompanyID
                      AND P.IsActive = 1
                      AND P.IsPurchaseable = 1
                      AND P.IsService = 0
                      AND P.UnitID = U.UnitID;
                `);

            if (itemResult.recordset.length === 0) {
                fail(
                    400,
                    `Purchase line ${i + 1} has an invalid product or unit. Use the product's configured active unit.`
                );
            }

            const product = itemResult.recordset[0];
            const vatRate = Number(product.VATRate);

            if (
                !Number.isFinite(vatRate) ||
                vatRate < 0 ||
                vatRate > 100
            ) {
                fail(
                    400,
                    `Product VAT rate on line ${i + 1} is invalid.`
                );
            }

            const decimalPlaces = Number(product.DecimalPlaces);

            if (
                decimalPlaces >= 0 &&
                decimalPlaces <= 3 &&
                Number(line.Quantity.toFixed(decimalPlaces)) !==
                    line.Quantity
            ) {
                fail(
                    400,
                    `Quantity on line ${i + 1} exceeds the unit's allowed decimal places.`
                );
            }

            line.VatRate = vatRate;
        }

        // Recalculate totals using the same rules as POST /draft.
        const subtotalCents = draft.Details.reduce(
            (sum, line) => sum + line.GrossCents,
            0
        );

        const lineDiscountCents = draft.Details.reduce(
            (sum, line) => sum + line.LineDiscountCents,
            0
        );

        const remainingCents =
            subtotalCents - lineDiscountCents;

        if (draft.OverallDiscountCents > remainingCents) {
            fail(
                400,
                "Overall discount cannot exceed the amount remaining after line discounts."
            );
        }

        // Allocate the overall discount proportionally.
        // The final eligible line receives any rounding remainder.
        let allocatedSoFar = 0;

        let remainingEligibleLines = draft.Details.filter(
            line =>
                line.GrossCents - line.LineDiscountCents > 0
        ).length;

        for (const line of draft.Details) {
            const baseCents =
                line.GrossCents - line.LineDiscountCents;

            if (
                baseCents <= 0 ||
                draft.OverallDiscountCents === 0
            ) {
                line.OverallDiscountCents = 0;
                continue;
            }

            remainingEligibleLines--;

            if (remainingEligibleLines === 0) {
                line.OverallDiscountCents =
                    draft.OverallDiscountCents - allocatedSoFar;
            } else {
                line.OverallDiscountCents = Math.floor(
                    draft.OverallDiscountCents * baseCents /
                    Math.max(remainingCents, 1)
                );

                allocatedSoFar += line.OverallDiscountCents;
            }
        }

        // Calculate tax and final line totals.
        for (const line of draft.Details) {
            const taxableCents = Math.max(
                0,
                line.GrossCents -
                    line.LineDiscountCents -
                    line.OverallDiscountCents
            );

            line.TaxCents = Math.round(
                taxableCents * line.VatRate / 100
            );

            line.TotalCents = taxableCents + line.TaxCents;

            line.TotalDiscountCents =
                line.LineDiscountCents +
                line.OverallDiscountCents;
        }

        const totalDiscountCents =
            lineDiscountCents + draft.OverallDiscountCents;

        const taxCents = draft.Details.reduce(
            (sum, line) => sum + line.TaxCents,
            0
        );

        // Other charges and payments remain disabled in Stage 1.
        const otherChargeCents = 0;
        const paidCents = 0;

        const netCents =
            subtotalCents -
            totalDiscountCents +
            taxCents +
            otherChargeCents;

        if (
            subtotalCents < 0 ||
            totalDiscountCents < 0 ||
            taxCents < 0 ||
            netCents < 0 ||
            netCents > 999999999999999
        ) {
            fail(
                400,
                "Calculated purchase totals exceed the supported range."
            );
        }

        // Update the EXISTING header. Do not generate a new DraftNo.
        // Invoice-tax settings are deliberately left unchanged.
        const headerResult = await new sql.Request(transaction)
            .input("PurchaseDraftID", sql.BigInt, draftID)
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .input("PurchaseDate", sql.Date, draft.PurchaseDate)
            .input("SupplierID", sql.Int, draft.SupplierID)
            .input("WarehouseID", sql.Int, draft.WarehouseID)
            .input("InvoiceNo", sql.NVarChar(100), draft.InvoiceNo)
            .input("InvoiceDate", sql.Date, draft.InvoiceDate)
            .input("SubTotal", sql.Decimal(18, 2), fromCents(subtotalCents))
            .input("DiscountAmount", sql.Decimal(18, 2), fromCents(totalDiscountCents))
            .input("OverallDiscountAmount", sql.Decimal(19, 4), fromCents(draft.OverallDiscountCents))
            .input("TaxAmount", sql.Decimal(18, 2), fromCents(taxCents))
            .input("OtherCharge", sql.Decimal(18, 2), fromCents(otherChargeCents))
            .input("NetAmount", sql.Decimal(18, 2), fromCents(netCents))
            .input("PaidAmount", sql.Decimal(18, 2), fromCents(paidCents))
            .input("Remarks", sql.NVarChar(500), draft.Remarks)
            .input("ModifiedBy", sql.Int, updatedBy)
            .query(`
                UPDATE dbo.PurchaseDrafts
                SET
                    PurchaseDate = @PurchaseDate,
                    SupplierID = @SupplierID,
                    WarehouseID = @WarehouseID,
                    InvoiceNo = @InvoiceNo,
                    InvoiceDate = @InvoiceDate,
                    SubTotal = @SubTotal,
                    DiscountAmount = @DiscountAmount,
                    OverallDiscountAmount = @OverallDiscountAmount,
                    TaxAmount = @TaxAmount,
                    OtherCharge = @OtherCharge,
                    NetAmount = @NetAmount,
                    PaidAmount = @PaidAmount,
                    Remarks = @Remarks,
                    ModifiedBy = @ModifiedBy,
                    ModifiedDate = GETDATE()
                OUTPUT
                    INSERTED.PurchaseDraftID,
                    INSERTED.DraftNo,
                    INSERTED.NetAmount,
                    INSERTED.Status
                WHERE PurchaseDraftID = @PurchaseDraftID
                  AND CompanyID = @CompanyID
                  AND (
                      @IsSuperAdmin = 1
                      OR BranchID = @BranchID
                  )
                  AND Status = N'Draft'
                  AND PostedPurchaseID IS NULL;
            `);

        const savedDraft = headerResult.recordset[0];

        if (!savedDraft) {
            fail(
                409,
                "The draft is no longer editable. Please reload the draft list."
            );
        }

        // Replace detail lines within the SAME transaction.
        await new sql.Request(transaction)
            .input("PurchaseDraftID", sql.BigInt, draftID)
            .query(`
                DELETE FROM dbo.PurchaseDraftDetails
                WHERE PurchaseDraftID = @PurchaseDraftID;
            `);

        for (const line of draft.Details) {
            await new sql.Request(transaction)
                .input("PurchaseDraftID", sql.BigInt, draftID)
                .input("ProductID", sql.Int, line.ProductID)
                .input("UnitID", sql.Int, line.UnitID)
                .input("BatchNo", sql.NVarChar(100), line.BatchNo)
                .input("SerialNo", sql.NVarChar(100), line.SerialNo)
                .input("ExpiryDate", sql.Date, line.ExpiryDate)
                .input("Quantity", sql.Decimal(18, 3), line.Quantity)
                .input("FreeQuantity", sql.Decimal(18, 3), line.FreeQuantity)
                .input("UnitPrice", sql.Decimal(18, 4), line.UnitPrice)
                .input("DiscountAmount", sql.Decimal(18, 2), fromCents(line.TotalDiscountCents))
                .input("TaxRate", sql.Decimal(9, 4), line.VatRate)
                .input("TaxAmount", sql.Decimal(18, 2), fromCents(line.TaxCents))
                .input("LineTotal", sql.Decimal(18, 2), fromCents(line.TotalCents))
                .input("TaxEntryMethod", sql.NVarChar(20), "Rate")
                .input("Remarks", sql.NVarChar(300), line.Remarks)
                .query(`
                    INSERT INTO dbo.PurchaseDraftDetails (
                        PurchaseDraftID,
                        ProductID,
                        UnitID,
                        BatchNo,
                        SerialNo,
                        ExpiryDate,
                        Quantity,
                        FreeQuantity,
                        UnitPrice,
                        DiscountAmount,
                        TaxRate,
                        TaxAmount,
                        LineTotal,
                        TaxEntryMethod,
                        Remarks
                    )
                    VALUES (
                        @PurchaseDraftID,
                        @ProductID,
                        @UnitID,
                        @BatchNo,
                        @SerialNo,
                        @ExpiryDate,
                        @Quantity,
                        @FreeQuantity,
                        @UnitPrice,
                        @DiscountAmount,
                        @TaxRate,
                        @TaxAmount,
                        @LineTotal,
                        @TaxEntryMethod,
                        @Remarks
                    );
                `);
        }

        await transaction.commit();
        transactionStarted = false;

        return res.status(200).json({
            success: true,
            message: "Purchase draft updated successfully. Stock and accounting were not changed.",
            data: {
                PurchaseDraftID: savedDraft.PurchaseDraftID,
                DraftNo: savedDraft.DraftNo,
                PurchaseDate: draft.PurchaseDate,
                SubTotal: fromCents(subtotalCents),
                DiscountAmount: fromCents(totalDiscountCents),
                TaxAmount: fromCents(taxCents),
                OtherCharge: 0,
                NetAmount: fromCents(netCents),
                PaidAmount: 0,
                Status: savedDraft.Status
            }
        });
    } catch (error) {
        if (transactionStarted && transaction) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error(
                    "Purchase draft update rollback error:",
                    rollbackError
                );
            }
        }

        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                success: false,
                message: "A purchase draft conflict occurred. Please reload and try again."
            });
        }

        console.error("Update purchase draft error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update purchase draft. All draft changes were rolled back."
        });
    }
});

 // POST /api/purchase/draft
 // Save a draft in the dedicated draft tables.
 // This route must not update stock or accounting.
 router.post("/draft", async (req, res) => {
    const scope = getUserScope(req);

    if (!scope) {
        return res.status(403).json({
            success: false,
            message: "Your company or branch access is not configured."
        });
    }

    const createdBy = Number(req.user?.userId);

    if (!Number.isSafeInteger(createdBy) || createdBy <= 0) {
        return res.status(403).json({
            success: false,
            message: "Your authenticated user ID is invalid."
        });
    }

    const validation = validateDraftBody(req.body);

    if (validation.error) {
        return res.status(400).json({
            success: false,
            message: validation.error
        });
    }

    const draft = validation.data;

    const transaction = new sql.Transaction(await poolPromise);
    let transactionStarted = false;

    try {
        await transaction.begin();
        transactionStarted = true;

        // Validate supplier within the authenticated company and branch scope.
        const supplierResult = await new sql.Request(transaction)
            .input("SupplierID", sql.Int, draft.SupplierID)
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .query(`
                SELECT SupplierID
                FROM dbo.Suppliers
                WHERE SupplierID = @SupplierID
                  AND CompanyID = @CompanyID
                  AND IsActive = 1
                  AND (
                      @IsSuperAdmin = 1
                      OR BranchID = @BranchID
                      OR BranchID IS NULL
                  );
            `);

        if (supplierResult.recordset.length === 0) {
            await transaction.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "The selected supplier is inactive, invalid, or not authorized."
            });
        }

        // Validate warehouse within the authenticated company and branch scope.
        const warehouseResult = await new sql.Request(transaction)
            .input("WarehouseID", sql.Int, draft.WarehouseID)
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .query(`
                SELECT WarehouseID
                FROM dbo.Warehouses
                WHERE WarehouseID = @WarehouseID
                  AND CompanyID = @CompanyID
                  AND IsActive = 1
                  AND (
                      @IsSuperAdmin = 1
                      OR BranchID = @BranchID
                  );
            `);

        if (warehouseResult.recordset.length === 0) {
            await transaction.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "The selected warehouse is inactive, invalid, or not authorized."
            });
        }

        // Validate each product and its configured active unit.
        for (let i = 0; i < draft.Details.length; i++) {
            const line = draft.Details[i];

            const itemResult = await new sql.Request(transaction)
                .input("ProductID", sql.Int, line.ProductID)
                .input("UnitID", sql.Int, line.UnitID)
                .input("CompanyID", sql.Int, scope.companyID)
                .query(`
                    SELECT
                        P.ProductID,
                        P.UnitID,
                        P.VATRate,
                        P.PurchasePrice,
                        U.DecimalPlaces
                    FROM dbo.Products AS P
                    INNER JOIN dbo.Units AS U
                        ON U.UnitID = @UnitID
                       AND U.CompanyID = @CompanyID
                       AND U.IsActive = 1
                    WHERE P.ProductID = @ProductID
                      AND P.CompanyID = @CompanyID
                      AND P.IsActive = 1
                      AND P.IsPurchaseable = 1
                      AND P.IsService = 0
                      AND P.UnitID = U.UnitID;
                `);

            if (itemResult.recordset.length === 0) {
                await transaction.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: `Purchase line ${i + 1} has an invalid product or unit. Use the product's configured active unit.`
                });
            }

            const product = itemResult.recordset[0];
            const vatRate = Number(product.VATRate);

            if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
                await transaction.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: `Product VAT rate on line ${i + 1} is invalid.`
                });
            }

            const decimalPlaces = Number(product.DecimalPlaces);

            if (
                decimalPlaces >= 0 &&
                decimalPlaces <= 3 &&
                Number(line.Quantity.toFixed(decimalPlaces)) !== line.Quantity
            ) {
                await transaction.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: `Quantity on line ${i + 1} exceeds the unit's allowed decimal places.`
                });
            }

            line.VatRate = vatRate;
        }

        const subtotalCents = draft.Details.reduce(
            (sum, line) => sum + line.GrossCents,
            0
        );

        const lineDiscountCents = draft.Details.reduce(
            (sum, line) => sum + line.LineDiscountCents,
            0
        );

        const remainingCents = subtotalCents - lineDiscountCents;

        if (draft.OverallDiscountCents > remainingCents) {
            await transaction.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Overall discount cannot exceed the amount remaining after line discounts."
            });
        }

        // Allocate the overall discount proportionally.
        // The final eligible line receives any rounding remainder.
        let allocatedSoFar = 0;
        let eligibleLines = 0;

        for (const line of draft.Details) {
            if (line.GrossCents - line.LineDiscountCents > 0) {
                eligibleLines++;
            }
        }

        let remainingEligibleLines = eligibleLines;

        for (const line of draft.Details) {
            const baseCents =
                line.GrossCents - line.LineDiscountCents;

            if (baseCents <= 0 || draft.OverallDiscountCents === 0) {
                line.OverallDiscountCents = 0;
                continue;
            }

            remainingEligibleLines--;

            if (remainingEligibleLines === 0) {
                line.OverallDiscountCents =
                    draft.OverallDiscountCents - allocatedSoFar;
            } else {
                line.OverallDiscountCents = Math.floor(
                    draft.OverallDiscountCents * baseCents /
                    Math.max(remainingCents, 1)
                );

                allocatedSoFar += line.OverallDiscountCents;
            }
        }

        // Calculate VAT after both discounts.
        for (const line of draft.Details) {
            const taxableCents = Math.max(
                0,
                line.GrossCents -
                line.LineDiscountCents -
                line.OverallDiscountCents
            );

            line.TaxCents = Math.round(
                taxableCents * line.VatRate / 100
            );

            line.TotalCents = taxableCents + line.TaxCents;
            line.TotalDiscountCents =
                line.LineDiscountCents + line.OverallDiscountCents;
        }

        const totalDiscountCents =
            lineDiscountCents + draft.OverallDiscountCents;

        const taxCents = draft.Details.reduce(
            (sum, line) => sum + line.TaxCents,
            0
        );

        // Other charges and payments remain disabled in Stage 1.
        const otherChargeCents = 0;
        const paidCents = 0;

        const netCents =
            subtotalCents -
            totalDiscountCents +
            taxCents +
            otherChargeCents;

        if (
            subtotalCents < 0 ||
            totalDiscountCents < 0 ||
            taxCents < 0 ||
            netCents < 0 ||
            netCents > 999999999999999
        ) {
            await transaction.rollback();
            transactionStarted = false;

            return res.status(400).json({
                success: false,
                message: "Calculated purchase totals exceed the supported range."
            });
        }

        // Generate a draft reference, not an official purchase number.
        const draftNo = `DRAFT-${randomUUID()}`;

        // Insert the draft header into the dedicated draft table.
        const headerResult = await new sql.Request(transaction)
            .input("DraftNo", sql.NVarChar(50), draftNo)
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("PurchaseDate", sql.Date, draft.PurchaseDate)
            .input("SupplierID", sql.Int, draft.SupplierID)
            .input("WarehouseID", sql.Int, draft.WarehouseID)
            .input("InvoiceNo", sql.NVarChar(100), draft.InvoiceNo)
            .input("InvoiceDate", sql.Date, draft.InvoiceDate)
            .input("PurchaseType", sql.NVarChar(30), "Goods")
            .input("PaymentStatus", sql.NVarChar(30), "Unpaid")
            .input("SubTotal", sql.Decimal(18, 2), fromCents(subtotalCents))
            .input("DiscountAmount", sql.Decimal(18, 2), fromCents(totalDiscountCents))
            .input("OverallDiscountAmount", sql.Decimal(19, 4), fromCents(draft.OverallDiscountCents))
            .input("TaxAmount", sql.Decimal(18, 2), fromCents(taxCents))
            .input("OtherCharge", sql.Decimal(18, 2), fromCents(otherChargeCents))
            .input("NetAmount", sql.Decimal(18, 2), fromCents(netCents))
            .input("PaidAmount", sql.Decimal(18, 2), fromCents(paidCents))
            .input("Remarks", sql.NVarChar(500), draft.Remarks)
            .input("CreatedBy", sql.Int, createdBy)
            .query(`
                INSERT INTO dbo.PurchaseDrafts (
                    DraftNo,
                    CompanyID,
                    BranchID,
                    PurchaseDate,
                    SupplierID,
                    WarehouseID,
                    InvoiceNo,
                    InvoiceDate,
                    PurchaseType,
                    PaymentStatus,
                    SubTotal,
                    DiscountAmount,
                    OverallDiscountAmount,
                    TaxAmount,
                    OtherCharge,
                    NetAmount,
                    PaidAmount,
                    Remarks,
                    Status,
                    CreatedBy
                )
                OUTPUT
                    INSERTED.PurchaseDraftID,
                    INSERTED.DraftNo,
                    INSERTED.NetAmount,
                    INSERTED.Status
                VALUES (
                    @DraftNo,
                    @CompanyID,
                    @BranchID,
                    @PurchaseDate,
                    @SupplierID,
                    @WarehouseID,
                    @InvoiceNo,
                    @InvoiceDate,
                    @PurchaseType,
                    @PaymentStatus,
                    @SubTotal,
                    @DiscountAmount,
                    @OverallDiscountAmount,
                    @TaxAmount,
                    @OtherCharge,
                    @NetAmount,
                    @PaidAmount,
                    @Remarks,
                    N'Draft',
                    @CreatedBy
                );
            `);

        const savedDraft = headerResult.recordset[0];

        // Insert all lines against the draft header.
        for (const line of draft.Details) {
            await new sql.Request(transaction)
                .input("PurchaseDraftID", sql.BigInt, savedDraft.PurchaseDraftID)
                .input("ProductID", sql.Int, line.ProductID)
                .input("UnitID", sql.Int, line.UnitID)
                .input("BatchNo", sql.NVarChar(100), line.BatchNo)
                .input("SerialNo", sql.NVarChar(100), line.SerialNo)
                .input("ExpiryDate", sql.Date, line.ExpiryDate)
                .input("Quantity", sql.Decimal(18, 3), line.Quantity)
                .input("FreeQuantity", sql.Decimal(18, 3), line.FreeQuantity)
                .input("UnitPrice", sql.Decimal(18, 4), line.UnitPrice)
                .input("DiscountAmount", sql.Decimal(18, 2),fromCents(line.TotalDiscountCents))
                .input("TaxRate", sql.Decimal(9, 4), line.VatRate)
                .input("TaxAmount", sql.Decimal(18, 2), fromCents(line.TaxCents))
                .input("LineTotal", sql.Decimal(18, 2), fromCents(line.TotalCents))
                .input("TaxEntryMethod", sql.NVarChar(20), "Rate")
                .input("Remarks", sql.NVarChar(300), line.Remarks)
                .query(`
                    INSERT INTO dbo.PurchaseDraftDetails (
                        PurchaseDraftID,
                        ProductID,
                        UnitID,
                        BatchNo,
                        SerialNo,
                        ExpiryDate,
                        Quantity,
                        FreeQuantity,
                        UnitPrice,
                        DiscountAmount,
                        TaxRate,
                        TaxAmount,
                        LineTotal,
                        TaxEntryMethod,
                        Remarks
                    )
                    VALUES (
                        @PurchaseDraftID,
                        @ProductID,
                        @UnitID,
                        @BatchNo,
                        @SerialNo,
                        @ExpiryDate,
                        @Quantity,
                        @FreeQuantity,
                        @UnitPrice,
                        @DiscountAmount,
                        @TaxRate,
                        @TaxAmount,
                        @LineTotal,
                        @TaxEntryMethod,
                        @Remarks
                    );
                `);
        }

        await transaction.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Purchase draft saved successfully. Stock and accounting were not changed.",
            data: {
                PurchaseDraftID: savedDraft.PurchaseDraftID,
                DraftNo: savedDraft.DraftNo,
                PurchaseDate: draft.PurchaseDate,
                SubTotal: fromCents(subtotalCents),
                DiscountAmount: fromCents(totalDiscountCents),
                TaxAmount: fromCents(taxCents),
                OtherCharge: 0,
                NetAmount: fromCents(netCents),
                PaidAmount: 0,
                Status: savedDraft.Status
            }
        });
    } catch (error) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("Purchase draft rollback error:", rollbackError);
            }
        }

        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                success: false,
                message: "A purchase draft number conflict occurred. Please try saving again."
            });
        }

        console.error("Save purchase draft error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save purchase draft. No partial draft was committed."
        });
    }
 });


 /*
 * GET /api/purchase/drafts
 * Read-only draft history, scoped to the authenticated company and branch.
 */
 router.get("/drafts", async (req, res) => {
    const scope = getUserScope(req);

    if (!scope) {
        return res.status(403).json({
            success: false,
            message: "Your company or branch access is not configured."
        });
    }

    try {
        const pool = await poolPromise;

        const result = await pool.request()
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .query(`
                SELECT
                    D.PurchaseDraftID,
                    D.DraftNo,
                    D.PurchaseDate,
                    D.SupplierID,
                    S.SupplierName,
                    D.WarehouseID,
                    W.WarehouseName,
                    D.InvoiceNo,
                    D.InvoiceDate,
                    D.PurchaseType,
                    D.PaymentStatus,
                    D.SubTotal,
                    D.DiscountAmount,
                    D.TaxAmount,
                    D.OtherCharge,
                    D.NetAmount,
                    D.PaidAmount,
                    D.Status,
                    D.CreatedDate,
                    D.ModifiedDate,
                    D.PostedPurchaseID
                FROM dbo.PurchaseDrafts AS D
                INNER JOIN dbo.Suppliers AS S
                    ON S.SupplierID = D.SupplierID
                   AND S.CompanyID = D.CompanyID
                INNER JOIN dbo.Warehouses AS W
                    ON W.WarehouseID = D.WarehouseID
                   AND W.CompanyID = D.CompanyID
                WHERE
                    D.CompanyID = @CompanyID
                    AND (
                        @IsSuperAdmin = 1
                        OR D.BranchID = @BranchID
                    )
                ORDER BY
                    D.CreatedDate DESC,
                    D.PurchaseDraftID DESC;
            `);

        return res.json({
            success: true,
            data: result.recordset
        });
    } catch (error) {
        console.error("Purchase Draft History API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load authorized purchase drafts."
        });
    }
 });

 // GET /api/purchase
 // Read-only, company- and branch-authorized purchase history.
 router.get("/", async (req, res) => {
    const scope = getUserScope(req);

    if (!scope) {
        return res.status(403).json({
            success: false,
            message: "Your company or branch access is not configured."
        });
    }

    try {
        const pool = await poolPromise;

        const result = await pool.request()
            .input("CompanyID", sql.Int, scope.companyID)
            .input("BranchID", sql.Int, scope.branchID)
            .input("IsSuperAdmin", sql.Bit, scope.isSuperAdmin)
            .query(`
                SELECT
                    P.PurchaseID,
                    P.PurchaseNo,
                    P.PurchaseDate,
                    P.SupplierID,
                    S.SupplierName,
                    P.WarehouseID,
                    W.WarehouseName,
                    P.InvoiceNo,
                    P.PurchaseType,
                    P.PaymentStatus,
                    P.SubTotal,
                    P.DiscountAmount,
                    P.TaxAmount,
                    P.OtherCharge,
                    P.NetAmount,
                    P.PaidAmount,
                    P.IsPosted
                FROM dbo.Purchase AS P
                INNER JOIN dbo.Suppliers AS S
                    ON S.SupplierID = P.SupplierID
                   AND S.CompanyID = @CompanyID
                INNER JOIN dbo.Warehouses AS W
                    ON W.WarehouseID = P.WarehouseID
                   AND W.CompanyID = @CompanyID
                WHERE
                    (
                        @IsSuperAdmin = 1
                        OR (S.BranchID = @BranchID OR S.BranchID IS NULL)
                    )
                    AND
                    (
                        @IsSuperAdmin = 1
                        OR W.BranchID = @BranchID
                    )
                ORDER BY P.PurchaseDate DESC, P.PurchaseID DESC;
            `);

        return res.json({
            success: true,
            data: result.recordset
        });
    } catch (error) {
        console.error("Purchase API Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load authorized purchases."
        });
    }
 });

 module.exports = router;
