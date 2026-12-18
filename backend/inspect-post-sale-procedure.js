const { poolPromise } = require("./db");

async function main() {
    const pool = await poolPromise;

    const result = await pool.request().query(`
        SELECT OBJECT_DEFINITION(
            OBJECT_ID('dbo.sp_PostSale')
        ) AS ProcedureDefinition
    `);

    console.log(
        result.recordset[0]?.ProcedureDefinition ||
        "Procedure definition unavailable."
    );

    await pool.close();
}

main().catch(error => {
    console.error("Inspection failed:", error.message);
    process.exitCode = 1;
});
