const { poolPromise } = require("./db");

async function testDatabase() {
    console.log("Trying to connect...");

    try {
        const pool = await poolPromise;

        console.log("Connected!");

        const result = await pool.request().query(
            "SELECT DB_NAME() AS DatabaseName"
        );

        console.log("Database:", result.recordset);
    } catch (error) {
        console.error("ERROR:");
        console.error(error);
    }
}

testDatabase();
