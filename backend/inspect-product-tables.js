const { poolPromise, sql } = require('./db');

(async () => {
  try {
    const pool = await poolPromise;

    for (const table of ['Products', 'Units']) {
      const result = await pool.request()
        .input('tableName', sql.NVarChar(128), table)
        .query(`
          SELECT TABLE_SCHEMA, TABLE_NAME, COLUMN_NAME, DATA_TYPE
          FROM INFORMATION_SCHEMA.COLUMNS
          WHERE TABLE_SCHEMA = 'dbo'
            AND TABLE_NAME = @tableName
          ORDER BY ORDINAL_POSITION
        `);

      console.log(`\n--- ${table} ---`);
      console.table(result.recordset);
    }
  } catch (error) {
    console.error('Database inspection failed:', error.message);
  } finally {
    // Close the pool only if this script owns its lifecycle.
    // Otherwise, allow the process to exit normally.
  }
})();
