const { poolPromise } = require("./db");

(async () => {
    try {
        const pool = await poolPromise;

        const columns = await pool.request().query(`
            SELECT
                TABLE_NAME,
                COLUMN_NAME,
                IS_NULLABLE,
                COLUMN_DEFAULT,
                DATA_TYPE
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = 'dbo'
              AND TABLE_NAME IN (
                  'Products',
                  'Units',
                  'ProductCategories'
              )
            ORDER BY TABLE_NAME, ORDINAL_POSITION
        `);

        console.log("\n--- Required Fields and Defaults ---");
        console.table(columns.recordset);

        const indexes = await pool.request().query(`
            SELECT
                t.name AS TableName,
                i.name AS IndexName,
                i.is_unique AS IsUnique,
                c.name AS ColumnName,
                ic.key_ordinal AS KeyOrder
            FROM sys.indexes AS i
            INNER JOIN sys.tables AS t
                ON t.object_id = i.object_id
            INNER JOIN sys.index_columns AS ic
                ON ic.object_id = i.object_id
               AND ic.index_id = i.index_id
            INNER JOIN sys.columns AS c
                ON c.object_id = ic.object_id
               AND c.column_id = ic.column_id
            WHERE SCHEMA_NAME(t.schema_id) = 'dbo'
              AND t.name IN (
                  'Products',
                  'Units',
                  'ProductCategories'
              )
              AND i.is_unique = 1
              AND i.is_hypothetical = 0
              AND ic.is_included_column = 0
            ORDER BY t.name, i.name, ic.key_ordinal
        `);

        console.log("\n--- Unique Indexes ---");
        console.table(indexes.recordset);
    } catch (error) {
        console.error("Inspection failed:", error.message);
    }
})();
