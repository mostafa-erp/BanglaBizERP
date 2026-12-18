
const { poolPromise } = require("./db");

async function inspectPurchaseData() {
    try {
        const pool = await poolPromise;

        console.log("\n--- Purchase document sequences ---");
        const sequences = await pool.request().query(`
            SELECT *
            FROM dbo.NumberSequences
            WHERE DocumentType LIKE '%Purchase%'
            ORDER BY CompanyID, BranchID;
        `);
        console.table(sequences.recordset);

        console.log("\n--- Existing purchase summary ---");
        const purchases = await pool.request().query(`
            SELECT
                COUNT_BIG(*) AS TotalPurchases,
                SUM(CASE WHEN IsPosted = 1 THEN 1 ELSE 0 END)
                    AS PostedPurchases,
                SUM(CASE WHEN IsPosted = 0 THEN 1 ELSE 0 END)
                    AS UnpostedPurchases
            FROM dbo.Purchase;
        `);
        console.table(purchases.recordset);

        console.log("\n--- Recent purchase headers ---");
        const recent = await pool.request().query(`
            SELECT TOP (10)
                PurchaseID,
                PurchaseNo,
                PurchaseDate,
                SupplierID,
                WarehouseID,
                NetAmount,
                PaidAmount,
                PaymentStatus,
                IsPosted
            FROM dbo.Purchase
            ORDER BY PurchaseID DESC;
        `);
        console.table(recent.recordset);

    } catch (error) {
        console.error("Inspection failed:", error.message);
    } finally {
        process.exit();
    }
}

inspectPurchaseData();
