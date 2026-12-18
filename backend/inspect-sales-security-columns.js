const { poolPromise } = require("./db");

async function main() {
    const pool = await poolPromise;

    const result = await pool.request().query(`
        SELECT
            TABLE_NAME,
            COLUMN_NAME,
            DATA_TYPE,
            IS_NULLABLE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'dbo'
          AND TABLE_NAME IN (
              'Users',
              'SalesEntry',
              'SalesEntryDetail',
              'Warehouses',
              'Customers',
              'Products',
              'Stock'
          )
        ORDER BY TABLE_NAME, ORDINAL_POSITION;
    `);

    for (const row of result.recordset) {
        console.log(
            row.TABLE_NAME + " | " +
            row.COLUMN_NAME + " | " +
            row.DATA_TYPE + " | Nullable: " +
            row.IS_NULLABLE
        );
    }

    await pool.close();
}

main().catch(error => {
    console.error("Inspection failed:", error.message);
    process.exitCode = 1;
});
