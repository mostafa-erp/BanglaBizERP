const { poolPromise } = require("./db");

(async () => {
    try {
        const pool = await poolPromise;

        const categories = await pool.request().query(`
            SELECT ProductCategoryID, CompanyID, CategoryCode,
                   CategoryName, ParentCategoryID, IsActive
            FROM dbo.ProductCategories
            WHERE CompanyID = 1
            ORDER BY ProductCategoryID
        `);

        console.log("\n--- Company 1 Product Categories ---");
        console.table(categories.recordset);

        const units = await pool.request().query(`
            SELECT UnitID, CompanyID, UnitCode, UnitName,
                   DecimalPlaces, IsActive
            FROM dbo.Units
            WHERE CompanyID = 1
            ORDER BY UnitID
        `);

        console.log("\n--- Company 1 Units ---");
        console.table(units.recordset);
    } catch (error) {
        console.error("Inspection failed:", error.message);
    }
})();
