const { poolPromise } = require("./db");

async function main() {
    const pool = await poolPromise;

    const result = await pool.request().query(`
        SELECT
            u.UserID,
            u.UserName,
            u.CompanyID,
            u.BranchID,
            u.IsActive,
            u.IsLocked,
            r.RoleName,
            r.IsActive AS RoleIsActive
        FROM dbo.Users AS u
        LEFT JOIN dbo.UserRoles AS ur
            ON ur.UserID = u.UserID
        LEFT JOIN dbo.Roles AS r
            ON r.RoleID = ur.RoleID
        ORDER BY u.UserID, r.RoleName;
    `);

    console.table(result.recordset);
    await pool.close();
}

main().catch(error => {
    console.error("Inspection failed:", error.message);
    process.exitCode = 1;
});
