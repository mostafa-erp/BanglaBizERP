
const { poolPromise } = require("./db");

async function inspectExistingAccounts() {
    let pool;

    try {
        pool = await poolPromise;

        const summary = await pool.request().query(`
            SELECT
                AccountType,
                COUNT(*) AS AccountCount,
                SUM(CASE WHEN IsActive = 1 THEN 1 ELSE 0 END)
                    AS ActiveAccounts
            FROM dbo.Accounts
            GROUP BY AccountType
            ORDER BY AccountType;
        `);

        console.log("\n--- Account Type Summary ---");
        console.table(summary.recordset);

        const accounts = await pool.request().query(`
            SELECT TOP (50)
                AccountID,
                CompanyID,
                BranchID,
                AccountCode,
                AccountName,
                AccountType,
                ParentAccountID,
                IsControlAccount,
                IsActive
            FROM dbo.Accounts
            ORDER BY CompanyID, AccountCode;
        `);

        console.log("\n--- Existing Accounts (maximum 50) ---");
        console.table(accounts.recordset);
    } catch (error) {
        console.error("Account inspection failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

inspectExistingAccounts();
