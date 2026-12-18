
const { poolPromise } = require("./db");

async function inspectSuppliers() {
    try {
        const pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT
                TABLE_NAME,
                COLUMN_NAME,
                DATA_TYPE,
                CHARACTER_MAXIMUM_LENGTH,
                NUMERIC_PRECISION,
                NUMERIC_SCALE
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = 'dbo'
              AND TABLE_NAME IN ('Suppliers', 'SupplierCategories')
            ORDER BY TABLE_NAME, ORDINAL_POSITION;
        `);

        console.table(result.recordset);
    } catch (error) {
        console.error("Inspection failed:", error.message);
    } finally {
        process.exit();
    }
}

inspectSuppliers();
