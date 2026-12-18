import React, { useEffect, useState } from "react";
import "./App.css";
import { NavLink, Route, Routes } from "react-router-dom";
import Customers from "./Customers";
import Suppliers from "./Suppliers";
import Purchase from "./Purchase";

const API_BASE = "http://localhost:5000";


async function apiFetch(url, options = {}) {
    let session = null;

    try {
        const saved = sessionStorage.getItem("banglabiz_erp_session");
        session = saved ? JSON.parse(saved) : null;
    } catch {
        session = null;
    }

    return fetch(url, {
        ...options,
        headers: {
            ...(options.headers || {}),
            ...(session?.token
                ? { Authorization: `Bearer ${session.token}` }
                : {})
        }
    });
}

function Login({ onLogin }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");
        setLoading(true);

        try {
            const response = await fetch(`${API_BASE}/api/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Login failed.");
            }

            onLogin(result);
        } catch (err) {
            setError(err.message || "Unable to connect to the server.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="login-page">
            <form className="login-card" onSubmit={handleSubmit}>
                <h1>BanglaBizERP</h1>
                <p>Sign in to your ERP account</p>

                <label htmlFor="login-username">Username</label>
                <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={event => setUsername(event.target.value)}
                    autoComplete="username"
                    required
                />

                <label htmlFor="login-password">Password</label>
                <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                />

                {error && <p className="login-error">{error}</p>}

                <button type="submit" disabled={loading}>
                    {loading ? "Signing in..." : "Sign In"}
                </button>
            </form>
        </div>
    );
}


// =====================================================
// DASHBOARD
// =====================================================

function Dashboard() {
    return (
        <div className="page-container">
            <h1 style={{ color: "#111827", fontSize: "40px", fontWeight: 700, marginBottom: "8px" }}>
                 BanglaBizERP Dashboard
            </h1>

            <div className="dashboard-grid">
                <div className="dashboard-card">
                    <h3>Sales</h3>
                    <p>Sales Entry & Customer Management</p>
                </div>
                <div className="dashboard-card">
                    <h3>Purchase</h3>
                    <p>Purchase Entry & Supplier Management</p>
                </div>
                <div className="dashboard-card">
                    <h3>Inventory</h3>
                    <p>Stock & Warehouse Management</p>
                </div>
                <div className="dashboard-card">
                    <h3>Accounts</h3>
                    <p>Financial Accounting & Reports</p>
                </div>
            </div>
        </div>
    );
}


// =====================================================
// GENERIC MODULE PAGE
// =====================================================

function ModulePage({ title }) {
    return (
        <div className="page-container">
            <h1>{title}</h1>

            <div className="module-placeholder">
                <h2>{title}</h2>
                <p>Module is ready for development.</p>
            </div>
        </div>
    );
}


function Units() {
    const [units, setUnits] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadUnits() {
            try {
                const response = await apiFetch(`${API_BASE}/api/units`);
                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || `Request failed (${response.status})`
                    );
                }

                if (!cancelled) {
                    setUnits(result.data || []);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Unable to load units.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadUnits();

        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <div className="page-container">
            <h1 style={{ color: "#111827", fontSize: "28px", fontWeight: 700, marginBottom: "8px" }}>
                Units / UOM
            </h1>
            <p>Manage and review product units of measurement.</p>

            {loading && <p>Loading units...</p>}

            {error && (
                <p role="alert" style={{ color: "red" }}>
                    Units could not be loaded: {error}
                </p>
            )}

            {!loading && !error && (
                <div style={{ overflowX: "auto" }}>
                    <table>
                        <thead>
                            <tr>
                                <th>Code</th>
                                <th>Unit Name</th>
                                <th>Decimal Places</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {units.map(unit => (
                                <tr key={unit.UnitID}>
                                    <td>{unit.UnitCode}</td>
                                    <td>{unit.UnitName}</td>
                                    <td>{unit.DecimalPlaces}</td>
                                    <td>
                                        {unit.IsActive ? "Active" : "Inactive"}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {units.length === 0 && <p>No units found.</p>}
                </div>
            )}
        </div>
    );
}


function Accounts() {
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadAccounts() {
            try {
                const response = await apiFetch(`${API_BASE}/api/accounts`);
                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || `Request failed (${response.status})`
                    );
                }

                if (!cancelled) {
                    setAccounts(result.data || []);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Unable to load accounts.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadAccounts();

        return () => {
            cancelled = true;
        };
    }, []);

    const parentNames = Object.fromEntries(
        accounts.map(account => [
            Number(account.AccountID),
            account.AccountName
        ])
    );

    return (
        <div className="page-container">
            <h1 style={{ color: "#111827", fontSize: "40px", fontWeight: 700, marginBottom: "8px" }}>
                 Chart of Accounts
            </h1>
            <p>View the accounts configured for your company.</p>

            {loading && <p>Loading accounts...</p>}

            {error && (
                <p role="alert" className="login-error">
                    {error}
                </p>
            )}

            {!loading && !error && (
                <>
                    <p>Total accounts: {accounts.length}</p>

                    <div style={{ overflowX: "auto" }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>Account Code</th>
                                    <th>Account Name</th>
                                    <th>Account Type</th>
                                    <th>Parent Account</th>
                                    <th>Control Account</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {accounts.map(account => (
                                    <tr key={account.AccountID}>
                                        <td>{account.AccountCode}</td>
                                        <td>{account.AccountName}</td>
                                        <td>{account.AccountType}</td>
                                        <td>
                                            {account.ParentAccountID == null
                                                ? "—"
                                                : parentNames[
                                                    Number(account.ParentAccountID)
                                                ] || "—"}
                                        </td>
                                        <td>
                                            {account.IsControlAccount
                                                ? "Yes"
                                                : "No"}
                                        </td>
                                        <td>
                                            {account.IsActive
                                                ? "Active"
                                                : "Inactive"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {accounts.length === 0 && (
                        <p>No accounts found for this company.</p>
                    )}
                </>
            )}
        </div>
    );
}

// =====================================================
// SALES MODULE
// =====================================================

function Sales() {

    const [customers, setCustomers] = useState([]);
    const [warehouses, setWarehouses] = useState([]);
    const [products, setProducts] = useState([]);

    const [customerID, setCustomerID] = useState("");
    const [warehouseID, setWarehouseID] = useState("");
    const [productID, setProductID] = useState("");
    const [batches, setBatches] = useState([]);
    const [selectedBatchID, setSelectedBatchID] = useState("");

    const [quantity, setQuantity] = useState(1);
    const [unitPrice, setUnitPrice] = useState(0);

    const [items, setItems] = useState([]);

    const [discountAmount, setDiscountAmount] = useState(0);
    const [taxAmount, setTaxAmount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [savedInvoice, setSavedInvoice] = useState(null);

    const [showSalesHistory, setShowSalesHistory] = useState(false);
    const [salesHistory, setSalesHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    // =================================================
    // LOAD CUSTOMERS
    // =================================================

    useEffect(() => {

        apiFetch(`${API_BASE}/api/sales/customers`)
            .then(response => {

                if (!response.ok) {
                    throw new Error(`Customers API returned ${response.status}`);
                }

                return response.json();
            })
            .then(result => {

                if (result.success) {
                    setCustomers(result.data);
                } else {
                    throw new Error(result.message || "Failed to load customers");
                }
            })
            .catch(err => {
                console.error("Customer loading error:", err);
                setError(`Customer loading error: ${err.message}`);
            });

    }, []);


    // =================================================
    // LOAD WAREHOUSES
    // =================================================

    useEffect(() => {

        apiFetch(`${API_BASE}/api/sales/warehouses`)
            .then(response => {

                if (!response.ok) {
                    throw new Error(`Warehouses API returned ${response.status}`);
                }

                return response.json();
            })
            .then(result => {

                if (result.success) {

                    setWarehouses(result.data);

                    // Automatically select first warehouse
                    if (result.data.length > 0) {
                        setWarehouseID(String(result.data[0].WarehouseID));
                    }

                } else {
                    throw new Error(result.message || "Failed to load warehouses");
                }
            })
            .catch(err => {
                console.error("Warehouse loading error:", err);
                setError(`Warehouse loading error: ${err.message}`);
            });

    }, []);


    // =================================================
    // LOAD PRODUCTS
    // =================================================

    useEffect(() => {

        apiFetch(`${API_BASE}/api/sales/products`)
            .then(response => {

                if (!response.ok) {
                    throw new Error(`Products API returned ${response.status}`);
                }

                return response.json();
            })
            .then(result => {

                if (result.success) {
                    setProducts(result.data);
                } else {
                    throw new Error(result.message || "Failed to load products");
                }
            })
            .catch(err => {
                console.error("Product loading error:", err);
                setError(`Product loading error: ${err.message}`);
            })
            .finally(() => {
                setLoading(false);
            });

    }, []);


    // =================================================
    // LOAD AVAILABLE BATCHES
    // =================================================

    useEffect(() => {
        if (!productID || !warehouseID) {
            setBatches([]);
            setSelectedBatchID("");
            return;
        }

        const selectedProduct = products.find(
            p => String(p.ProductID) === String(productID)
        );

        if (!selectedProduct) {
            setBatches([]);
            setSelectedBatchID("");
            return;
        }

        setBatches([]);
        setSelectedBatchID("");

        const params = new URLSearchParams({
            productID: String(productID),
            warehouseID: String(warehouseID),
            unitID: String(selectedProduct.UnitID)
        });

        apiFetch(`${API_BASE}/api/sales/batches?${params.toString()}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(
                        `Batches API returned ${response.status}`
                    );
                }

                return response.json();
            })
            .then(result => {
                if (result.success) {
                    setBatches(result.data);
                } else {
                    throw new Error(
                        result.message || "Failed to load batches"
                    );
                }
            })
            .catch(err => {
                console.error("Batch loading error:", err);
                setError(`Batch loading error: ${err.message}`);
            });

    }, [productID, warehouseID, products]);

    // =================================================
    // PRODUCT CHANGE
    // =================================================

    const handleProductChange = (e) => {

        const id = e.target.value;

        setProductID(id);

        const product = products.find(
            p => String(p.ProductID) === String(id)
        );

        if (product) {
            setUnitPrice(Number(product.SalePrice || 0));
        } else {
            setUnitPrice(0);
        }
    };


    // =================================================
    // ADD ITEM
    // =================================================

    const addItem = () => {

    console.log("ADD ITEM FUNCTION STARTED");
    console.log("productID:", productID);
    console.log("quantity:", quantity);
    console.log("unitPrice:", unitPrice);
    console.log("selectedBatchID:", selectedBatchID);
    console.log("products count:", products.length);
    console.log("batches:", batches);

    setMessage("");
    setError("");
        if (!productID) {
            setError("Please select a product.");
            return;
        }

        if (!quantity || Number(quantity) <= 0) {
            setError("Quantity must be greater than zero.");
            return;
        }

        if (!unitPrice || Number(unitPrice) <= 0) {
            setError("Unit price must be greater than zero.");
            return;
        }

        const product = products.find(
            p => String(p.ProductID) === String(productID)
        );

        if (!product) {
            setError("Selected product was not found.");
            return;
        }


        const selectedBatch = batches.find(
            batch => String(batch.StockID) === String(selectedBatchID)
        );

        if (!selectedBatch) {
            setError("Please select a valid batch.");
            return;
        }

        const qty = Number(quantity);
        const price = Number(unitPrice);

        const alreadyAddedQty = items
            .filter(
                item => String(item.stockID) === String(selectedBatch.StockID)
            )
            .reduce(
                (sum, item) => sum + Number(item.quantity || 0),
                0
            );

        if (
            qty + alreadyAddedQty >
            Number(selectedBatch.QuantityOnHand)
        ) {
            setError(
                `Insufficient batch stock. Available: ${
                    Number(selectedBatch.QuantityOnHand) - alreadyAddedQty
                }`
            );
            return;
        }

        const total = qty * price;

        const newItem = {
            productID: product.ProductID,
            productCode: product.ProductCode,
            productName: product.ProductName,
            unitID: product.UnitID,
            quantity: qty,
            unitPrice: price,
            costPrice: Number(product.PurchasePrice || 0),
            discountPercent: 0,
            discountAmount: 0,
            taxPercent: 0,
            taxAmount: 0,
            totalAmount: total,

            // Batch fields will be added in the next step.

            stockID: selectedBatch.StockID,
            batchNo: selectedBatch.BatchNo || null,
            serialNo: selectedBatch.SerialNo || null,
            expiryDate: selectedBatch.ExpiryDate
                ? new Date(selectedBatch.ExpiryDate)
                    .toISOString()
                    .slice(0, 10)
                : null

        };

        setItems(prev => [...prev, newItem]);

        setProductID("");
        setSelectedBatchID("");
        setQuantity(1);
        setUnitPrice(0);
    };


    // =================================================
    // REMOVE ITEM
    // =================================================

    const removeItem = (index) => {

        setItems(prev =>
            prev.filter((_, i) => i !== index)
        );
    };


    // =================================================
    // CALCULATIONS
    // =================================================

    const subTotal = items.reduce(
        (sum, item) => sum + Number(item.totalAmount || 0),
        0
    );

    const discount = Number(discountAmount || 0);

    const tax = Number(taxAmount || 0);

    const netAmount = subTotal - discount + tax;

    const paidAmount = netAmount;

    const dueAmount = 0;


    // =================================================
    // SAVE SALE
    // =================================================

    const saveSale = async () => {

        setMessage("");
        setError("");

        if (!warehouseID) {
            setError("Please select a warehouse.");
            return;
        }

        if (items.length === 0) {
            setError("Please add at least one product.");
            return;
        }

        try {

            setSaving(true);

            const today = new Date()
                .toISOString()
                .substring(0, 10);

            const invoiceNo =
                "INV-" +
                Date.now();

            const payload = {

                companyID: 1,

                branchID: 1,

                warehouseID: Number(warehouseID),

                invoiceNo: invoiceNo,

                salesDate: today,

                customerID:
                    customerID
                        ? Number(customerID)
                        : null,

                customerName:
                    customerID
                        ? customers.find(
                            c =>
                                String(c.CustomerID) ===
                                String(customerID)
                        )?.CustomerName || null
                        : null,

                salesType: "CASH",

                paymentMethod: "CASH",

                subTotal: subTotal,

                discountAmount: discount,

                taxAmount: tax,

                otherCharge: 0,

                netAmount: netAmount,

                paidAmount: paidAmount,

                dueAmount: dueAmount,

                remarks: null,

                userID: 1,

                details: items
            };


            const response = await apiFetch(
                `${API_BASE}/api/sales`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(payload)
                }
            );


            const result = await response.json();


            if (!response.ok || !result.success) {

                throw new Error(
                    result.message ||
                    "Failed to save sale."
                );
            }

const invoice = {
    invoiceNo: result.invoiceNo || invoiceNo,
    salesDate: today,
    customerName: customerID
        ? customers.find(
            c => String(c.CustomerID) === String(customerID)
          )?.CustomerName || "Walk-in Customer"
        : "Walk-in Customer",
    salesType: "CASH",
    paymentMethod: "CASH",
    items: [...items],
    subTotal,
    discountAmount: discount,
    taxAmount: tax,
    otherCharge: 0,
    netAmount,
    paidAmount,
    dueAmount
};

setSavedInvoice(invoice);

setMessage(
    `Sale saved successfully. Invoice: ${invoice.invoiceNo}`
);

            setItems([]);


            setCustomerID("");

            setDiscountAmount(0);

            setTaxAmount(0);


        } catch (err) {

            console.error("Sales save error:", err);

            setError(
                err.message ||
                "Failed to save sale."
            );

        } finally {

            setSaving(false);
        }
    };


const loadSalesHistory = async () => {
    setShowSalesHistory(true);
    setHistoryLoading(true);
    setError("");
    setMessage("");

    try {
        const response = await apiFetch(`${API_BASE}/api/sales/history`);
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Failed to load sales history."
            );
        }

        setSalesHistory(result.data || []);
    } catch (err) {
        console.error("Sales history loading error:", err);
        setError(err.message || "Failed to load sales history.");
    } finally {
        setHistoryLoading(false);
    }
};

const viewSavedInvoice = async (salesID) => {
    setError("");
    setMessage("");

    try {
        const response = await apiFetch(`${API_BASE}/api/sales/${salesID}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Failed to load invoice."
            );
        }

        const data = result.data;

        const invoice = {
            salesID: data.SalesID,
            invoiceNo: data.InvoiceNo || "",
            salesDate: data.SalesDate
                ? String(data.SalesDate).slice(0, 10)
                : "",
            customerName: data.CustomerName || "Walk-in Customer",
            salesType: data.SalesType || "",
            paymentMethod: data.PaymentMethod || "",
            items: (data.details || []).map(item => ({
                productID: item.ProductID,
                productCode: item.ProductCode || "",
                productName: item.ProductName || "",
                unitID: item.UnitID,
                batchNo: item.BatchNo || "",
                serialNo: item.SerialNo || "",
                expiryDate: item.ExpiryDate || null,
                quantity: Number(item.Quantity || 0),
                unitPrice: Number(item.UnitPrice || 0),
                totalAmount: Number(item.TotalAmount || 0),
                discountAmount: Number(item.DiscountAmount || 0),
                taxAmount: Number(item.TaxAmount || 0)
            })),
            subTotal: Number(data.SubTotal || 0),
            discountAmount: Number(data.DiscountAmount || 0),
            taxAmount: Number(data.TaxAmount || 0),
            otherCharge: Number(data.OtherCharge || 0),
            netAmount: Number(data.NetAmount || 0),
            paidAmount: Number(data.PaidAmount || 0),
            dueAmount: Number(data.DueAmount || 0)
        };

        setSavedInvoice(invoice);
        setShowSalesHistory(false);
    } catch (err) {
        console.error("Saved invoice loading error:", err);
        setError(err.message || "Failed to load invoice.");
    }
};

    // =================================================
    // LOADING
    // =================================================

    if (loading) {

        return (
            <div className="page-container">

                <h1>Sales Entry</h1>

                <div className="loading-box">
                    Loading Sales module...
                </div>

            </div>
        );
    }


  if (showSalesHistory) {
    return (
        <div className="page-container sales-page">
            <div className="page-header">
                <div>
                    <h1>Sales History</h1>
                    <p className="page-subtitle">
                        View and reprint existing posted invoices
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setShowSalesHistory(false)}
                >
                    Back to Sales Entry
                </button>
            </div>

            {error && (
                <div className="alert alert-error">{error}</div>
            )}

            {historyLoading ? (
                <div className="loading-box">
                    Loading sales history...
                </div>
            ) : (
                <div className="sales-card">
                    <div className="table-container">
                        <table className="sales-table">
                            <thead>
                                <tr>
                                    <th>Invoice No</th>
                                    <th>Date</th>
                                    <th>Customer</th>
                                    <th>Net Amount(৳)</th>
                                    <th>Paid(৳)</th>
                                    <th>Due(৳)</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {salesHistory.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="empty-row">
                                            No posted invoices found.
                                        </td>
                                    </tr>
                                ) : (
                                    salesHistory.map(invoice => (
                                        <tr key={invoice.SalesID}>
                                            <td>{invoice.InvoiceNo}</td>
                                            <td>
                                                {invoice.SalesDate
                                                    ? String(invoice.SalesDate).slice(0, 10)
                                                    : ""}
                                            </td>
                                            <td>
                                                {invoice.CustomerName || "Walk-in Customer"}
                                            </td>
                                            <td>
                                                {Number(invoice.NetAmount || 0).toFixed(2)}
                                            </td>
                                            <td>
                                                {Number(invoice.PaidAmount || 0).toFixed(2)}
                                            </td>
                                            <td>
                                                {Number(invoice.DueAmount || 0).toFixed(2)}
                                            </td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="btn btn-primary btn-small"
                                                    onClick={() => viewSavedInvoice(invoice.SalesID)}
                                                >
                                                    View &amp; Print
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
  }

    // =================================================
    // SALES UI
    // =================================================

   return (
    savedInvoice ? (
        <div className="page-container sales-page invoice-page">
            <div className="sales-card invoice-print-area">
                <h1>BanglaBizERP</h1>
                <h2>SALES INVOICE</h2>

                <p>
                    <strong>Invoice No:</strong> {savedInvoice.invoiceNo}
                </p>
                <p>
                    <strong>Date:</strong> {savedInvoice.salesDate}
                </p>
                <p>
                    <strong>Customer:</strong> {savedInvoice.customerName}
                </p>

                <table className="sales-table">
                    <thead>
                        <tr>
                            <th>SL</th>
                            <th>Product</th>
                            <th>Batch</th>
                            <th>Qty</th>
                            <th>Unit Price</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {savedInvoice.items.map((item, index) => (
                            <tr key={index}>
                                <td>{index + 1}</td>
                                <td>{item.productName}</td>
                                <td>{item.batchNo || "-"}</td>
                                <td>{item.quantity}</td>
                                <td>
                                    ৳{Number(item.unitPrice || 0).toFixed(2)}
                                </td>
                                <td>
                                    ৳{Number(item.totalAmount || 0).toFixed(2)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="totals-box">
                    <p>Subtotal: ৳{Number(savedInvoice.subTotal || 0).toFixed(2)}</p>
                    <p>Discount: ৳{Number(savedInvoice.discountAmount || 0).toFixed(2)}</p>
                    <p>Tax: ৳{Number(savedInvoice.taxAmount || 0).toFixed(2)}</p>
                    <h3>Net Amount: ৳{Number(savedInvoice.netAmount || 0).toFixed(2)}</h3>
                    <p>Paid: ৳{Number(savedInvoice.paidAmount || 0).toFixed(2)}</p>
                    <p>Due: ৳{Number(savedInvoice.dueAmount || 0).toFixed(2)}</p>
                </div>
            </div>

            <div className="sales-actions invoice-actions">
                <button type="button" onClick={() => window.print()}>
                    Print Invoice
                </button>
                <button type="button" onClick={() => setSavedInvoice(null)}>
                    Back to Sales Entry
                </button>
            </div>
        </div>
    ) : (
        <div className="page-container sales-page">

             <div className="page-header">
                <div>
                   <h1>Sales Entry</h1>
                   <p className="page-subtitle">
                       Create and post customer sales invoices
                  </p>
                </div>

            <button
                  type="button"
                  className="btn btn-primary"
              onClick={loadSalesHistory}
            >
                 Sales History
            </button>
           </div>

            {/* ERROR */}

            {error && (

                <div className="alert alert-error">

                    {error}

                </div>

            )}


            {/* SUCCESS */}

            {message && (

                <div className="alert alert-success">

                    {message}

                </div>

            )}


            {/* SALES HEADER */}

            <div className="sales-card">

                <h2>Invoice Information</h2>

                <div className="form-grid">


                    {/* CUSTOMER */}

                    <div className="form-group">

                        <label>
                            Customer
                        </label>

                        <select
                            value={customerID}
                            onChange={e =>
                                setCustomerID(e.target.value)
                            }
                        >

                            <option value="">
                                Walk-in Customer
                            </option>

                            {customers.map(customer => (

                                <option
                                    key={customer.CustomerID}
                                    value={customer.CustomerID}
                                >

                                    {customer.CustomerCode} -{" "}
                                    {customer.CustomerName}

                                </option>

                            ))}

                        </select>

                    </div>


                    {/* WAREHOUSE */}

                    <div className="form-group">

                        <label>
                            Warehouse
                        </label>

                        <select
                            value={warehouseID}
                            onChange={e =>
                                setWarehouseID(e.target.value)
                            }
                        >

                            <option value="">
                                Select Warehouse
                            </option>

                            {warehouses.map(warehouse => (

                                <option
                                    key={warehouse.WarehouseID}
                                    value={warehouse.WarehouseID}
                                >

                                    {warehouse.WarehouseCode} -{" "}
                                    {warehouse.WarehouseName}

                                </option>

                            ))}

                        </select>

                    </div>


                    {/* SALES TYPE */}

                    <div className="form-group">

                        <label>
                            Sales Type
                        </label>

                        <select defaultValue="CASH">

                            <option value="CASH">
                                Cash
                            </option>

                            <option value="CREDIT">
                                Credit
                            </option>

                        </select>

                    </div>


                    {/* PAYMENT */}

                    <div className="form-group">

                        <label>
                            Payment Method
                        </label>

                        <select defaultValue="CASH">

                            <option value="CASH">
                                Cash
                            </option>

                            <option value="BANK">
                                Bank
                            </option>

                            <option value="MOBILE">
                                Mobile Banking
                            </option>

                        </select>

                    </div>

                </div>

            </div>


            {/* PRODUCT ENTRY */}

            <div className="sales-card">

                <h2>Add Product</h2>

                <div className="product-entry-grid">


                    <div className="form-group product-field">

                        <label>
                            Product
                        </label>

                        <select
                            value={productID}
                            onChange={handleProductChange}
                        >

                            <option value="">
                                Select Product
                            </option>

                            {products.map(product => (

                                <option
                                    key={product.ProductID}
                                    value={product.ProductID}
                                >

                                    {product.ProductCode} -{" "}
                                    {product.ProductName}

                                </option>

                            ))}

                        </select>

                    </div>

                    <div className="form-group">
                        <label>Batch</label>

                        <select
                            value={selectedBatchID}
                            onChange={e =>
                                setSelectedBatchID(e.target.value)
                            }
                            disabled={!productID || !warehouseID}
                        >
                            <option value="">
                                Select Batch
                            </option>

                            {batches.map(batch => (
                                <option
                                    key={batch.StockID}
                                    value={batch.StockID}
                                >
                                    {batch.BatchNo || "No Batch"}
                                    {" — Exp: "}
                                    {batch.ExpiryDate
                                        ? new Date(batch.ExpiryDate)
                                            .toLocaleDateString()
                                        : "N/A"}
                                    {" — Stock: "}
                                    {batch.QuantityOnHand}
                                </option>
                            ))}
                        </select>
                    </div>


                    <div className="form-group">

                        <label>
                            Quantity
                        </label>

                        <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={quantity}
                            onChange={e =>
                                setQuantity(e.target.value)
                            }
                        />

                    </div>


                    <div className="form-group">

                        <label>
                            Unit Price
                        </label>

                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={unitPrice}
                            onChange={e =>
                                setUnitPrice(e.target.value)
                            }
                        />

                    </div>


                    <div className="form-group add-button-group">

                        <label>&nbsp;</label>

                        <button
                            type="button"
                            className="btn btn-primary"
                          onClick={() => {
                            console.log("ADD PRODUCT BUTTON CLICKED");
                               addItem();
                             }}
                        >

                            + Add Product

                        </button>

                    </div>

                </div>

            </div>


            {/* SALES DETAILS */}

            <div className="sales-card">

                <h2>Sales Details</h2>

                <div className="table-container">

                    <table className="sales-table">

                        <thead>

                            <tr>

                                <th>#</th>

                                <th>Product</th>

                                <th>Qty</th>

                                <th>Unit Price</th>

                                <th>Total</th>

                                <th>Action</th>

                            </tr>

                        </thead>

                        <tbody>

                            {items.length === 0 ? (

                                <tr>

                                    <td
                                        colSpan="6"
                                        className="empty-row"
                                    >

                                        No products added.

                                    </td>

                                </tr>

                            ) : (

                                items.map((item, index) => (

                                    <tr key={index}>

                                        <td>
                                            {index + 1}
                                        </td>

                                        <td>

                                            <strong>
                                                {item.productCode}
                                            </strong>

                                            <br />

                                            {item.productName}

                                        </td>

                                        <td>
                                            {item.quantity}
                                        </td>

                                        <td>
                                            {Number(
                                                item.unitPrice
                                            ).toFixed(2)}
                                        </td>

                                        <td>

                                            {Number(
                                                item.totalAmount
                                            ).toFixed(2)}

                                        </td>

                                        <td>

                                            <button
                                                type="button"
                                                className="btn btn-danger btn-small"
                                                onClick={() =>
                                                    removeItem(index)
                                                }
                                            >

                                                Remove

                                            </button>

                                        </td>

                                    </tr>

                                ))

                            )}

                        </tbody>

                    </table>

                </div>

            </div>


            {/* TOTALS */}

            <div className="sales-card totals-card">

                <div className="totals-grid">

                    <div></div>

                    <div className="totals-box">

                        <div className="total-row">

                            <span>
                                Sub Total
                            </span>

                            <strong>
                                {subTotal.toFixed(2)}
                            </strong>

                        </div>


                        <div className="total-row">

                            <span>
                                Discount
                            </span>

                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={discountAmount}
                                onChange={e =>
                                    setDiscountAmount(
                                        e.target.value
                                    )
                                }
                            />

                        </div>


                        <div className="total-row">

                            <span>
                                Tax
                            </span>

                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={taxAmount}
                                onChange={e =>
                                    setTaxAmount(
                                        e.target.value
                                    )
                                }
                            />

                        </div>


                        <div className="total-row net-total">

                            <span>
                                Net Amount
                            </span>

                            <strong>
                                {netAmount.toFixed(2)}
                            </strong>

                        </div>

                    </div>

                </div>

            </div>


            {/* SAVE */}

            <div className="sales-actions">

                <button
                    type="button"
                    className="btn btn-success btn-large"
                    onClick={saveSale}
                    disabled={saving}
                >

                    {saving
                        ? "Saving..."
                        : "Save & Post Sale"}

                </button>

            </div>

        </div>
    ));
}


// =====================================================
// MAIN APP
// =====================================================


function App() {
    const [authData, setAuthData] = useState(() => {
        try {
            const saved = sessionStorage.getItem("banglabiz_erp_session");
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });

    function handleLogin(result) {
        const session = {
            token: result.token,
            user: result.user
        };

        sessionStorage.setItem(
            "banglabiz_erp_session",
            JSON.stringify(session)
        );

        setAuthData(session);
    }

    if (!authData?.token || !authData?.user) {
        return <Login onLogin={handleLogin} />;
    }

    return (
        <div className="erp-layout">

            <aside className="erp-sidebar">
                <div className="sidebar-brand">
                    <div className="sidebar-brand-icon">B</div>
                    <div>
                        <div className="sidebar-brand-title">BanglaBizERP</div>
                        <div className="sidebar-brand-subtitle">
                            Business Management
                        </div>
                    </div>
                </div>

                <div className="sidebar-section-label">MAIN MENU</div>

                <nav className="sidebar-nav">
                    <NavLink
                        to="/"
                        end
                        className={({ isActive }) =>
                            isActive ? "sidebar-link active" : "sidebar-link"
                        }
                    >
                        <span className="sidebar-icon">▦</span>
                        <span>Dashboard</span>
                    </NavLink>

                    <NavLink
                        to="/sales"
                        className={({ isActive }) =>
                            isActive ? "sidebar-link active" : "sidebar-link"
                        }
                    >
                        <span className="sidebar-icon">↗</span>
                        <span>Sales</span>
                    </NavLink>

                    <NavLink
                        to="/purchase"
                        className={({ isActive }) =>
                            isActive ? "sidebar-link active" : "sidebar-link"
                        }
                    >
                        <span className="sidebar-icon">🛒</span>
                        <span>Purchase</span>
                    </NavLink>

<div className="sidebar-section-label">
    INVENTORY / STOCK MANAGEMENT
</div>
<NavLink
    to="/inventory"
    className={({ isActive }) =>
        isActive ? "sidebar-link active" : "sidebar-link"
    }
>
    <span className="sidebar-icon">▤</span>
    <span>Inventory / Stock</span>
</NavLink>

<NavLink
    to="/units"
    className={({ isActive }) =>
        isActive ? "sidebar-link active" : "sidebar-link"
    }
>
    <span className="sidebar-icon">⚖</span>
    <span>Units / UOM</span>
</NavLink>

<div className="sidebar-section-label">GENERAL MANAGEMENT</div>

<NavLink
    to="/customers"
    className={({ isActive }) =>
        isActive ? "sidebar-link active" : "sidebar-link"
    }
>
    <span className="sidebar-icon">♙</span>
    <span>Customers</span>
</NavLink>

                    <NavLink
                        to="/suppliers"
                        className={({ isActive }) =>
                            isActive ? "sidebar-link active" : "sidebar-link"
                        }
                    >
                        <span className="sidebar-icon">♧</span>
                        <span>Suppliers</span>
                    </NavLink>
     <div className="sidebar-section-label">FINANCE MANAGEMENT</div>
            <NavLink
                        to="/accounts"
                        className={({ isActive }) =>
                            isActive ? "sidebar-link active" : "sidebar-link"
                        }
                    >
                        <span className="sidebar-icon">৳</span>
                        <span>Accounts</span>
            </NavLink>

            <NavLink
                        to="/reports"
                        className={({ isActive }) =>
                            isActive ? "sidebar-link active" : "sidebar-link"
                        }
                    >
                        <span className="sidebar-icon">▥</span>
                        <span>Reports</span>
            </NavLink>
        </nav>


                <div className="sidebar-footer">
                    <div className="sidebar-footer-title">BanglaBizERP</div>
                    <div className="sidebar-footer-text">
                        Business Management System
                    </div>

                    <div className="sidebar-user">
                        <div className="sidebar-user-name">
                            {authData.user.fullName || authData.user.username}
                        </div>
                        <div className="sidebar-user-role">
                            {authData.user.role}
                        </div>
                    </div>

                    <button
                        type="button"
                        className="sidebar-logout-button"
                        onClick={() => {
                            sessionStorage.removeItem("banglabiz_erp_session");
                            setAuthData(null);
                        }}
                    >
                        Logout
                    </button>
                </div>

            </aside>

            <div className="erp-main">
                <header className="erp-topbar">
                    <div>
                        <div className="topbar-title">BanglaBizERP</div>
                        <div className="topbar-subtitle">
                            Enterprise Resource Planning
                        </div>
                    </div>

                    <div className="topbar-status">
                        <span className="status-dot"></span>
                        System Workspace
                    </div>
                </header>

                <main className="erp-content">
                    <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/sales" element={<Sales />} />
                        <Route
                            path="/purchase"
                            element={<Purchase />}
                        />
                        <Route
                            path="/inventory"
                            element={<ModulePage title="Inventory / Stock" />}
                        />
                        <Route path="/units" element={<Units />} />
                       <Route
                            path="/accounts"
                            element={<Accounts />}
                        />

                        <Route
                             path="/customers"
                             element={<Customers />}
                         />

                       <Route path="/suppliers" element={<Suppliers />} />

                        <Route
                            path="/reports"
                            element={<ModulePage title="Reports" />}
                        />
                    </Routes>
                </main>

                <footer className="erp-footer">
                    BanglaBizERP © 2026
                </footer>
            </div>
        </div>
    );
}

export default App;
