const { poolPromise } = require("./db");

async function main() {
    const pool = await poolPromise;

    const result = await pool.request().query(`
        SELECT
            CustomerID,
            CustomerCode,
            CustomerName,
            CompanyID,
            BranchID,
            IsActive
        FROM dbo.Customers
        ORDER BY CustomerID;
    `);

    console.table(result.recordset);
    await pool.close();
}

main().catch(error => {
    console.error("Inspection failed:", error.message);
    process.exitCode = 1;
});
