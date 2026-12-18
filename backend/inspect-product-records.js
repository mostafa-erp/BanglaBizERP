const { poolPromise } = require('./db');

(async () => {
  try {
    const pool = await poolPromise;

    const products = await pool.request().query(`
      SELECT TOP 10
        ProductID, CompanyID, ProductCode, ProductName,
        UnitID, PurchasePrice, SalePrice, IsActive
      FROM dbo.Products
      ORDER BY ProductID
    `);

    console.log('\n--- Existing Products ---');
    console.table(products.recordset);

    const units = await pool.request().query(`
      SELECT
        UnitID, CompanyID, UnitCode, UnitName,
        DecimalPlaces, IsActive
      FROM dbo.Units
      ORDER BY UnitID
    `);

    console.log('\n--- Existing Units ---');
    console.table(units.recordset);
  } catch (error) {
    console.error('Inspection failed:', error.message);
  }
})();
