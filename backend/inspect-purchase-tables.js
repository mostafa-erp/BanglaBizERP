
const { poolPromise } = require("./db");

async function inspectPurchaseStructure() {
    try {
        const pool = await poolPromise;

        console.log("\n--- Purchase-related identity columns ---");

        const identities = await pool.request().query(`
            SELECT
                OBJECT_NAME(c.object_id) AS TableName,
                c.name AS ColumnName,
                TYPE_NAME(c.user_type_id) AS DataType,
                c.is_identity AS IsIdentity,
                dc.definition AS DefaultDefinition
            FROM sys.columns c
            LEFT JOIN sys.default_constraints dc
                ON c.default_object_id = dc.object_id
            WHERE OBJECT_NAME(c.object_id) IN (
                'Purchase',
                'PurchaseDetails',
                'PaymentEntry',
                'PaymentAllocation'
            )
            ORDER BY TableName, c.column_id;
        `);

        console.table(identities.recordset);

        console.log("\n--- Foreign key relationships ---");

        const foreignKeys = await pool.request().query(`
            SELECT
                OBJECT_NAME(fkc.parent_object_id) AS TableName,
                COL_NAME(
                    fkc.parent_object_id,
                    fkc.parent_column_id
                ) AS ColumnName,
                OBJECT_NAME(fkc.referenced_object_id) AS ReferencedTable,
                COL_NAME(
                    fkc.referenced_object_id,
                    fkc.referenced_column_id
                ) AS ReferencedColumn
            FROM sys.foreign_key_columns fkc
            WHERE OBJECT_NAME(fkc.parent_object_id) IN (
                'Purchase',
                'PurchaseDetails',
                'PaymentEntry',
                'PaymentAllocation'
            )
            ORDER BY TableName, ColumnName;
        `);

        console.table(foreignKeys.recordset);

        console.log("\n--- Purchase-related triggers ---");

        const triggers = await pool.request().query(`
            SELECT
                OBJECT_NAME(parent_id) AS TableName,
                name AS TriggerName,
                is_disabled AS IsDisabled
            FROM sys.triggers
            WHERE OBJECT_NAME(parent_id) IN (
                'Purchase',
                'PurchaseDetails',
                'PaymentEntry',
                'PaymentAllocation'
            )
            ORDER BY TableName, TriggerName;
        `);

        console.table(triggers.recordset);

    } catch (error) {
        console.error("Inspection failed:", error.message);
    } finally {
        process.exit();
    }
}

inspectPurchaseStructure();
