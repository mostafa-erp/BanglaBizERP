const { poolPromise } = require("./db");

(async () => {
    try {
        const pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT
                TABLE_NAME,
                COLUMN_NAME,
                DATA_TYPE
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = 'dbo'
              AND TABLE_NAME = 'ProductCategories'
            ORDER BY ORDINAL_POSITION
        `);

        console.table(result.recordset);
    } catch (error) {
        console.error("Inspection failed:", error.message);
    }
})();
