
const { poolPromise } = require("./db");

async function inspectAccountingStructure() {
    let pool;

    try {
        pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT
                TABLE_NAME,
                ORDINAL_POSITION,
                COLUMN_NAME,
                DATA_TYPE,
                CHARACTER_MAXIMUM_LENGTH,
                IS_NULLABLE
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = 'dbo'
              AND TABLE_NAME IN (
                  'Accounts',
                  'JournalEntry',
                  'JournalEntryDetail'
              )
            ORDER BY TABLE_NAME, ORDINAL_POSITION;
        `);

        console.table(result.recordset);
    } catch (error) {
        console.error(
            "Accounting structure inspection failed:",
            error.message
        );
        process.exitCode = 1;
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

inspectAccountingStructure();
