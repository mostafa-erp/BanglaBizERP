
const { poolPromise, sql } = require("./db");

async function inspect() {
    const pool = await poolPromise;

    console.log("\n--- Existing purchase record counts ---");
    const counts = await pool.request().query(`
        SELECT
            IsPosted,
            COUNT_BIG(*) AS PurchaseCount
        FROM dbo.Purchase
        GROUP BY IsPosted;

        SELECT
            COUNT_BIG(*) AS PurchaseDetailCount
        FROM dbo.PurchaseDetails;
    `);

    for (const result of counts.recordsets) {
        console.table(result);
    }

    console.log("\n--- Keys and indexes ---");
    const keys = await pool.request().query(`
        SELECT
            OBJECT_NAME(i.object_id) AS TableName,
            i.name AS IndexName,
            i.is_primary_key AS IsPrimaryKey,
            i.is_unique AS IsUnique
        FROM sys.indexes AS i
        WHERE i.object_id IN (
            OBJECT_ID('dbo.Purchase'),
            OBJECT_ID('dbo.PurchaseDetails')
        )
          AND i.name IS NOT NULL
        ORDER BY TableName, IndexName;
    `);
    console.table(keys.recordset);

    console.log("\n--- Foreign keys ---");
    const foreignKeys = await pool.request().query(`
        SELECT
            OBJECT_NAME(parent_object_id) AS TableName,
            name AS ForeignKeyName,
            OBJECT_NAME(referenced_object_id) AS ReferencesTable
        FROM sys.foreign_keys
        WHERE parent_object_id IN (
            OBJECT_ID('dbo.Purchase'),
            OBJECT_ID('dbo.PurchaseDetails')
        )
        ORDER BY TableName, ForeignKeyName;
    `);
    console.table(foreignKeys.recordset);

    await pool.close();
}

inspect().catch(error => {
    console.error("Inspection failed:", error.message);
    process.exitCode = 1;
});
