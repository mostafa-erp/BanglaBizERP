const express = require("express");
const cors = require("cors");

require("dotenv").config();

const salesRoutes = require("./routes/sales");
const purchaseRoutes = require("./routes/purchase");
const authRoutes = require("./routes/auth");
const unitsRoutes = require("./routes/units");
const accountsRoutes = require("./routes/accounts");
const customerRoutes = require("./routes/customer");
const supplierRoutes = require("./routes/supplier");
const authMiddleware = require("./middleware/authMiddleware");

const app = express();

app.use(cors());
app.use(express.json());

// Public authentication API
app.use("/api/auth", authRoutes);

// Protected Sales API — valid JWT required
app.use("/api/sales", authMiddleware, salesRoutes);
// Protected Purchase API — valid JWT required
app.use("/api/purchase", authMiddleware, purchaseRoutes);

// Protected Units API — valid JWT required
app.use("/api/units", authMiddleware, unitsRoutes);
app.use("/api/accounts", authMiddleware, accountsRoutes);
// Protected Customer API — valid JWT required
app.use("/api/customers", authMiddleware, customerRoutes);
// Protected Supplier API — valid JWT required
app.use("/api/suppliers", authMiddleware, supplierRoutes);

// Test API
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "BanglaBizERP Backend API is running"
    });
});

const PORT = 5000;

app.listen(PORT, () => {
    console.log(`BanglaBizERP API running at http://localhost:${PORT}`);
});