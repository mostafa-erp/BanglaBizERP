
const { poolPromise } = require("./db");

async function inspectUsers() {
    let pool;

    try {
        pool = await poolPromise;


const result = await pool.request().query(`
    SELECT
        UserID,
        UserName,
        FullName,
        CompanyID,
        BranchID,
        IsActive,
        IsLocked,
        CASE
            WHEN PasswordHash IS NULL OR LTRIM(RTRIM(PasswordHash)) = ''
                THEN 'EMPTY'
            WHEN PasswordHash LIKE '$2a$%' OR PasswordHash LIKE '$2b$%' OR PasswordHash LIKE '$2y$%'
                THEN 'BCRYPT_FORMAT'
            WHEN PasswordHash LIKE '$argon2%'
                THEN 'ARGON2_FORMAT'
            ELSE 'OTHER_FORMAT'
        END AS PasswordHashFormat
    FROM dbo.Users
    ORDER BY UserID
`);


        console.table(result.recordset);

        for (const user of result.recordset) {
            const roles = await pool.request()
                .input("userID", require("mssql/msnodesqlv8").Int, user.UserID)
                .query(`
                    SELECT r.RoleName
                    FROM dbo.UserRoles AS ur
                    INNER JOIN dbo.Roles AS r
                        ON r.RoleID = ur.RoleID
                    WHERE ur.UserID = @userID
                `);

            console.log(
                `User: ${user.UserName} | Roles: ${
                    roles.recordset.map(r => r.RoleName).join(", ") || "No role assigned"
                }`
            );
        }
    } catch (error) {
        console.error("User inspection failed:", error.message);
    } finally {
        if (pool) {
            await pool.close();
        }
    }
}

inspectUsers();
