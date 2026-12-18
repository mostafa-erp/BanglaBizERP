const { poolPromise } = require("./db");

(async () => {
  try {
    const pool = await poolPromise;

    const result = await pool.request().query(`
      SELECT
          OBJECT_NAME(fkc.parent_object_id) AS TableName,
          COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS ColumnName,
          OBJECT_NAME(fkc.referenced_object_id) AS ReferencedTable,
          COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS ReferencedColumn
      FROM sys.foreign_key_columns AS fkc
      WHERE OBJECT_NAME(fkc.parent_object_id) IN ('Products', 'Units')
         OR OBJECT_NAME(fkc.referenced_object_id) IN ('Products', 'Units')
      ORDER BY TableName, ColumnName;
    `);

    console.table(result.recordset);
  } catch (error) {
    console.error("Inspection failed:", error.message);
  }
})();
