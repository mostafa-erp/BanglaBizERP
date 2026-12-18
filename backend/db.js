const sql = require("mssql/msnodesqlv8");

const config = {
    server: "localhost",
    database: "BanglaBizERP",
    options: {
        trustedConnection: true,
        trustServerCertificate: true
    }
};

const poolPromise = new sql.ConnectionPool(config)
    .connect()
    .then(pool => {
        console.log("SQL Server connected to BanglaBizERP");
        return pool;
    })
    .catch(err => {
        console.error("Database connection failed:", err);
        throw err;
    });

module.exports = {
    sql,
    poolPromise
};
