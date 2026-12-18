
const { poolPromise } = require("./db");

async function listTables() {
    let pool;

    try {
        pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT
                TABLE_SCHEMA,
                TABLE_NAME
            FROM INFORMATION_SCHEMA.TABLES
            WHERE TABLE_TYPE = 'BASE TABLE'
            ORDER BY TABLE_SCHEMA, TABLE_NAME
        `);

        console.table(result.recordset);
    } catch (error) {
        console.error("Table inspection failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

listTables();
