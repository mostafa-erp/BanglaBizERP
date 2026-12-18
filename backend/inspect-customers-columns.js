const { poolPromise } = require("./db");

async function main() {
    const pool = await poolPromise;

    const result = await pool.request().query(`
        SELECT
            COLUMN_NAME,
            DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = 'dbo'
          AND TABLE_NAME = 'Customers'
        ORDER BY ORDINAL_POSITION
    `);

    console.table(result.recordset);
    await pool.close();
}

main().catch(error => {
    console.error("Inspection failed:", error.message);
    process.exitCode = 1;
});
