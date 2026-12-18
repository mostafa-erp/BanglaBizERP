
const { poolPromise } = require("./db");

async function verifyPurchaseQuery() {
    try {
        const pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT
                P.PurchaseID,
                P.PurchaseNo,
                S.CompanyID AS SupplierCompanyID,
                S.BranchID AS SupplierBranchID,
                W.CompanyID AS WarehouseCompanyID,
                W.BranchID AS WarehouseBranchID,
                P.NetAmount,
                P.IsPosted
            FROM dbo.Purchase AS P
            INNER JOIN dbo.Suppliers AS S
                ON S.SupplierID = P.SupplierID
            INNER JOIN dbo.Warehouses AS W
                ON W.WarehouseID = P.WarehouseID
            ORDER BY P.PurchaseID;
        `);

        console.table(result.recordset);
        console.log("Read-only purchase query verification completed.");
    } catch (error) {
        console.error("Verification failed:", error.message);
    } finally {
        process.exit();
    }
}

verifyPurchaseQuery();
