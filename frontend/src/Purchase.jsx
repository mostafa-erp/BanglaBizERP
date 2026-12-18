import React, { useEffect, useMemo, useState } from "react";

const API_BASE = "http://localhost:5000";

const EMPTY_LINE = () => ({
    ProductID: "",
    Quantity: "1",
    UnitPrice: "",
    DiscountAmount: "0"
});

function getSession() {
    try {
        return JSON.parse(
            sessionStorage.getItem("banglabiz_erp_session") || "null"
        );
    } catch {
        return null;
    }
}

function money(value) {
    return Number(value || 0).toLocaleString("en-BD", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function today() {
    const date = new Date();
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function localDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString("en-GB", { timeZone: "UTC" });
}

// Parse JSON safely so an HTML error page produces a useful message.
async function readJsonResponse(response, label) {
    const text = await response.text();

    try {
        return text ? JSON.parse(text) : {};
    } catch {
        const preview = text.slice(0, 100).replace(/\s+/g, " ");
        throw new Error(
            `${label} returned a non-JSON response (HTTP ${response.status}). ` +
            `Check the API URL and backend route. Response begins: ${preview}`
        );
    }
}

export default function Purchase() {
    const [purchases, setPurchases] = useState([]);
    const [drafts, setDrafts] = useState([]);
    const [lookups, setLookups] = useState({
        suppliers: [],
        warehouses: [],
        products: [],
        units: []
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [draftHistoryError, setDraftHistoryError] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editingDraftID, setEditingDraftID] = useState(null);

    const [header, setHeader] = useState({
        PurchaseDate: today(),
        SupplierID: "",
        WarehouseID: "",
        InvoiceNo: "",
        InvoiceDate: "",
        Remarks: "",
        OverallDiscount: "0"
    });
    const [lines, setLines] = useState([EMPTY_LINE()]);

    const loadData = async () => {
        const session = getSession();

        if (!session?.token) {
            throw new Error("Your session is missing. Please sign in again.");
        }

        const headers = {
            Authorization: `Bearer ${session.token}`
        };

        const [historyResponse, lookupResponse] = await Promise.all([
            fetch(`${API_BASE}/api/purchase`, { headers }),
            fetch(`${API_BASE}/api/purchase/lookups`, { headers })
        ]);

        const [historyResult, lookupResult] = await Promise.all([
            readJsonResponse(historyResponse, "Purchase History API"),
            readJsonResponse(lookupResponse, "Purchase Lookups API")
        ]);

        if (!historyResponse.ok || !historyResult.success) {
            throw new Error(
                historyResult.message || "Unable to load purchase history."
            );
        }

        if (!lookupResponse.ok || !lookupResult.success) {
            throw new Error(
                lookupResult.message || "Unable to load purchase options."
            );
        }

        setPurchases(
            Array.isArray(historyResult.data) ? historyResult.data : []
        );
        setLookups(lookupResult.data || {
            suppliers: [],
            warehouses: [],
            products: [],
            units: []
        });

        // Draft History is independent: an unavailable draft endpoint
        // should not prevent the main Purchase screen from loading.
        try {
            setDraftHistoryError("");
            const draftsResponse = await fetch(
                `${API_BASE}/api/purchase/drafts`,
                { headers }
            );
            const draftsResult = await readJsonResponse(
                draftsResponse,
                "Purchase Draft History API"
            );

            if (!draftsResponse.ok || !draftsResult.success) {
                throw new Error(
                    draftsResult.message || "Unable to load draft history."
                );
            }

            setDrafts(
                Array.isArray(draftsResult.data) ? draftsResult.data : []
            );
        } catch (draftError) {
            setDrafts([]);
            setDraftHistoryError(
                draftError.message || "Unable to load draft history."
            );
        }
    };

    useEffect(() => {
        let cancelled = false;

        async function initialise() {
            try {
                setLoading(true);
                setError("");

                const session = getSession();
                if (!session?.token) {
                    throw new Error(
                        "Your session is missing. Please sign in again."
                    );
                }

                const headers = {
                    Authorization: `Bearer ${session.token}`
                };

                const [historyResponse, lookupResponse] = await Promise.all([
                    fetch(`${API_BASE}/api/purchase`, { headers }),
                    fetch(`${API_BASE}/api/purchase/lookups`, { headers })
                ]);

                const [historyResult, lookupResult] = await Promise.all([
                    readJsonResponse(historyResponse, "Purchase History API"),
                    readJsonResponse(lookupResponse, "Purchase Lookups API")
                ]);

                if (!historyResponse.ok || !historyResult.success) {
                    throw new Error(
                        historyResult.message || "Unable to load purchase history."
                    );
                }

                if (!lookupResponse.ok || !lookupResult.success) {
                    throw new Error(
                        lookupResult.message || "Unable to load purchase options."
                    );
                }

                if (cancelled) return;

                setPurchases(
                    Array.isArray(historyResult.data) ? historyResult.data : []
                );
                setLookups(lookupResult.data || {
                    suppliers: [],
                    warehouses: [],
                    products: [],
                    units: []
                });

                try {
                    setDraftHistoryError("");
                    const draftsResponse = await fetch(
                        `${API_BASE}/api/purchase/drafts`,
                        { headers }
                    );
                    const draftsResult = await readJsonResponse(
                        draftsResponse,
                        "Purchase Draft History API"
                    );

                    if (!draftsResponse.ok || !draftsResult.success) {
                        throw new Error(
                            draftsResult.message || "Unable to load draft history."
                        );
                    }

                    if (!cancelled) {
                        setDrafts(
                            Array.isArray(draftsResult.data)
                                ? draftsResult.data
                                : []
                        );
                    }
                } catch (draftError) {
                    if (!cancelled) {
                        setDrafts([]);
                        setDraftHistoryError(
                            draftError.message || "Unable to load draft history."
                        );
                    }
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Unable to load Purchase.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        initialise();

        return () => {
            cancelled = true;
        };
    }, []);

    const productsById = useMemo(() => {
        return Object.fromEntries(
            lookups.products.map(product => [
                String(product.ProductID),
                product
            ])
        );
    }, [lookups.products]);

    const calculations = useMemo(() => {
        const details = lines.map(line => {
            const product = productsById[String(line.ProductID)];
            const quantity = Number(line.Quantity || 0);
            const price = Number(line.UnitPrice || 0);
            const discount = Number(line.DiscountAmount || 0);
            const gross = quantity * price;
            const valid =
                quantity > 0 &&
                price >= 0 &&
                discount >= 0 &&
                discount <= gross;
            const base = Math.max(0, gross - discount);

            return {
                gross,
                discount,
                base,
                vatRate: Number(product?.VATRate || 0),
                vat: 0,
                total: 0,
                valid
            };
        });

        const subtotal = details.reduce((sum, item) => sum + item.gross, 0);
        const lineDiscount = details.reduce(
            (sum, item) => sum + item.discount,
            0
        );
        const afterLineDiscount = details.reduce(
            (sum, item) => sum + item.base,
            0
        );
        const overallDiscount = Number(header.OverallDiscount || 0);
        let allocated = 0;

        const eligibleIndexes = details
            .map((detail, index) => detail.base > 0 ? index : -1)
            .filter(index => index >= 0);
        const lastEligibleIndex = eligibleIndexes[eligibleIndexes.length - 1];

        details.forEach((item, index) => {
            let share = 0;

            if (
                afterLineDiscount > 0 &&
                overallDiscount > 0 &&
                item.base > 0
            ) {
                share = index === lastEligibleIndex
                    ? overallDiscount - allocated
                    : Math.round(
                        overallDiscount * item.base / afterLineDiscount * 100
                    ) / 100;
                allocated += share;
            }

            const taxable = Math.max(0, item.base - share);
            item.overallDiscount = share;
            item.vat = Math.round(
                taxable * item.vatRate / 100 * 100
            ) / 100;
            item.total = taxable + item.vat;
        });

        const vat = details.reduce((sum, item) => sum + item.vat, 0);
        const discountTotal = lineDiscount + overallDiscount;

        return {
            details,
            subtotal,
            lineDiscount,
            overallDiscount,
            discountTotal,
            vat,
            net: subtotal - discountTotal + vat,
            valid: details.every(item => item.valid) &&
                overallDiscount >= 0 &&
                overallDiscount <= afterLineDiscount
        };
    }, [lines, productsById, header.OverallDiscount]);

    const updateHeader = (field, value) => {
        setHeader(current => ({ ...current, [field]: value }));
    };

    const updateLine = (index, field, value) => {
        setLines(current => current.map((line, lineIndex) => {
            if (lineIndex !== index) return line;

            const next = { ...line, [field]: value };

            if (field === "ProductID") {
                const product = productsById[String(value)];
                next.UnitPrice = product
                    ? String(product.PurchasePrice ?? 0)
                    : "";
            }

            return next;
        }));
    };

    const startNewPurchase = () => {
        setError("");
        setMessage("");
        setHeader({
            PurchaseDate: today(),
            SupplierID: "",
            WarehouseID: "",
            InvoiceNo: "",
            InvoiceDate: "",
            Remarks: "",
            OverallDiscount: "0"
        });
        setLines([EMPTY_LINE()]);
        setShowForm(true);
    };

const handleEditDraft = async (draftID) => {
    const session = getSession();

    if (!session?.token) {
        setError("Your session is missing. Please sign in again.");
        return;
    }

    try {
        setError("");
        setMessage("");
        setSaving(true);

        const response = await fetch(
            `${API_BASE}/api/purchase/drafts/${draftID}`,
            {
                headers: {
                    Authorization: `Bearer ${session.token}`
                }
            }
        );

        const result = await readJsonResponse(
            response,
            "Load Purchase Draft API"
        );

        if (!response.ok || !result.success || !result.data) {
            throw new Error(
                result.message || "Unable to load the selected draft."
            );
        }

        const draft = result.data;

        setHeader({
            PurchaseDate: draft.PurchaseDate
                ? String(draft.PurchaseDate).slice(0, 10)
                : today(),
            SupplierID: String(draft.SupplierID ?? ""),
            WarehouseID: String(draft.WarehouseID ?? ""),
            InvoiceNo: draft.InvoiceNo ?? "",
            InvoiceDate: draft.InvoiceDate
                ? String(draft.InvoiceDate).slice(0, 10)
                : "",
            Remarks: draft.Remarks ?? "",
            OverallDiscount: "0"
        });

       setLines(
        Array.isArray(draft.Details) && draft.Details.length
            ? draft.Details.map(detail => ({
                ProductID: String(detail.ProductID ?? ""),
                Quantity: String(detail.Quantity ?? 1),
                FreeQuantity: String(detail.FreeQuantity ?? 0),
                UnitPrice: String(detail.UnitPrice ?? ""),
                DiscountAmount: String(detail.DiscountAmount ?? 0),
                BatchNo: detail.BatchNo ?? "",
                SerialNo: detail.SerialNo ?? "",
                ExpiryDate: detail.ExpiryDate
                    ? String(detail.ExpiryDate).slice(0, 10)
                    : "",
                Remarks: detail.Remarks ?? ""
            }))
            : [EMPTY_LINE()]
    );
        setEditingDraftID(String(draft.PurchaseDraftID));
        setShowForm(true);
        setMessage(`Draft loaded: ${draft.DraftNo}`);
    } catch (err) {
        setError(err.message || "Unable to load the selected draft.");
    } finally {
        setSaving(false);
    }
};

    const saveDraft = async event => {
        event.preventDefault();
        setError("");
        setMessage("");

        if (!header.SupplierID || !header.WarehouseID) {
            setError("Please select a supplier and warehouse.");
            return;
        }

        if (!lines.length || lines.some(line =>
            !line.ProductID ||
            line.Quantity === "" ||
            line.UnitPrice === "" ||
            Number(line.Quantity) <= 0 ||
            Number(line.UnitPrice) < 0
        )) {
            setError(
                "Please complete every purchase line with a product, quantity, and price."
            );
            return;
        }

        if (!calculations.valid) {
            setError(
                "Please check quantities, line discounts, and overall discount. Discounts cannot exceed the purchase value."
            );
            return;
        }

        const session = getSession();
        if (!session?.token) {
            setError("Your session is missing. Please sign in again.");
            return;
        }

        const payload = {
            PurchaseDate: header.PurchaseDate,
            SupplierID: Number(header.SupplierID),
            WarehouseID: Number(header.WarehouseID),
            InvoiceNo: header.InvoiceNo.trim() || null,
            InvoiceDate: header.InvoiceDate || null,
            Remarks: header.Remarks.trim() || null,
            OverallDiscountAmount: Number(header.OverallDiscount || 0),

            Details: lines.map(line => ({
                ProductID: Number(line.ProductID),

                UnitID: Number(
                    productsById[String(line.ProductID)]?.UnitID
                ) || null,

                Quantity: Number(line.Quantity),
                FreeQuantity: Number(line.FreeQuantity || 0),
                UnitPrice: Number(line.UnitPrice),
                DiscountAmount: Number(line.DiscountAmount || 0),

                BatchNo: line.BatchNo?.trim() || null,
                SerialNo: line.SerialNo?.trim() || null,
                ExpiryDate: line.ExpiryDate || null,
                Remarks: line.Remarks?.trim() || null
            }))
        };

        try {
            setSaving(true);
           const isUpdating = Boolean(editingDraftID);

                const response = await fetch(
                    isUpdating
                        ? `${API_BASE}/api/purchase/draft/${editingDraftID}`
                        : `${API_BASE}/api/purchase/draft`,
                    {
                        method: isUpdating ? "PUT" : "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${session.token}`
                        },
                        body: JSON.stringify(payload)
                    }
                );
            const result = await readJsonResponse(response, "Save Purchase Draft API");

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to save purchase draft."
                );
            }

            setMessage(
                `Draft saved successfully${result.data?.DraftNo
                    ? `: ${result.data.DraftNo}`
                    : "."}`
            );
            setShowForm(false);
            setEditingDraftID(null);
            await loadData();
        } catch (err) {
            setError(err.message || "Unable to save purchase draft.");
        } finally {
            setSaving(false);
        }
    };

    const thStyle = {
        textAlign: "left",
        padding: "10px 8px",
        borderBottom: "1px solid #ddd",
        whiteSpace: "nowrap"
    };

    const inputStyle = {
        width: "100%",
        boxSizing: "border-box",
        padding: "9px",
        border: "1px solid #cbd5e1",
        borderRadius: "6px"
    };

    return (
        <div className="page-container">
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap"
            }}>
                <div>
                    <h1 style={{
                        color: "#111827",
                        fontSize: "28px",
                        fontWeight: 700,
                        marginBottom: "8px"
                    }}>
                        Purchase
                    </h1>
                    <p>Manage purchase drafts and view purchase history.</p>
                </div>

                <button
                    type="button"
                    onClick={startNewPurchase}
                    disabled={loading}
                    style={{
                        padding: "10px 16px",
                        border: "none",
                        borderRadius: "6px",
                        background: "#1d4ed8",
                        color: "white",
                        cursor: loading ? "not-allowed" : "pointer"
                    }}
                >
                    + New Purchase
                </button>
            </div>

            {loading && <p>Loading purchases and lookup data...</p>}

            {error && (
                <div role="alert" style={{
                    color: "#b91c1c",
                    background: "#fef2f2",
                    padding: "10px",
                    borderRadius: "6px",
                    margin: "12px 0"
                }}>
                    {error}
                </div>
            )}

            {message && (
                <div role="status" style={{
                    color: "#166534",
                    background: "#f0fdf4",
                    padding: "10px",
                    borderRadius: "6px",
                    margin: "12px 0"
                }}>
                    {message}
                </div>
            )}

            {showForm && (
                <form onSubmit={saveDraft} style={{
                    background: "#fff",
                    padding: "20px",
                    border: "1px solid #e5e7eb",
                    borderRadius: "10px",
                    marginBottom: "24px"
                }}>
                    <h2 style={{
                        color: "#111827",
                        fontSize: "22px",
                        fontWeight: 700,
                        marginBottom: "12px"
                    }}>
                        New Purchase — Draft
                    </h2>
                    <p style={{ color: "#64748b" }}>
                        Saving a draft does not post stock or accounting entries.
                    </p>

                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                        gap: "14px"
                    }}>
                        <label>
                            Purchase Date *
                            <input
                                required
                                type="date"
                                max={today()}
                                value={header.PurchaseDate}
                                onChange={event => updateHeader(
                                    "PurchaseDate",
                                    event.target.value
                                )}
                                style={inputStyle}
                            />
                        </label>

                        <label>
                            Supplier *
                            <select
                                required
                                value={header.SupplierID}
                                onChange={event => updateHeader(
                                    "SupplierID",
                                    event.target.value
                                )}
                                style={inputStyle}
                            >
                                <option value="">Select supplier</option>
                                {lookups.suppliers.map(supplier => (
                                    <option
                                        key={supplier.SupplierID}
                                        value={supplier.SupplierID}
                                    >
                                        {supplier.SupplierName}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Warehouse *
                            <select
                                required
                                value={header.WarehouseID}
                                onChange={event => updateHeader(
                                    "WarehouseID",
                                    event.target.value
                                )}
                                style={inputStyle}
                            >
                                <option value="">Select warehouse</option>
                                {lookups.warehouses.map(warehouse => (
                                    <option
                                        key={warehouse.WarehouseID}
                                        value={warehouse.WarehouseID}
                                    >
                                        {warehouse.WarehouseName}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Supplier Invoice No.
                            <input
                                value={header.InvoiceNo}
                                maxLength={100}
                                onChange={event => updateHeader(
                                    "InvoiceNo",
                                    event.target.value
                                )}
                                style={inputStyle}
                            />
                        </label>

                        <label>
                            Supplier Invoice Date
                            <input
                                type="date"
                                max={today()}
                                value={header.InvoiceDate}
                                onChange={event => updateHeader(
                                    "InvoiceDate",
                                    event.target.value
                                )}
                                style={inputStyle}
                            />
                        </label>
                    </div>

                    <h3 style={{ marginTop: "24px" }}>Purchase Items</h3>
                    <div style={{ overflowX: "auto" }}>
                        <table style={{
                            width: "100%",
                            borderCollapse: "collapse",
                            minWidth: "800px"
                        }}>
                            <thead>
                                <tr>
                                    {[
                                        "Product",
                                        "Unit",
                                        "Quantity",
                                        "Unit Price (৳)",
                                        "Line Discount (৳)",
                                        "VAT %",
                                        "Line Total (৳)",
                                        "Action"
                                    ].map(text => (
                                        <th key={text} style={thStyle}>{text}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {lines.map((line, index) => {
                                    const product = productsById[String(line.ProductID)];
                                    const calc = calculations.details[index];

                                    return (
                                        <tr key={index}>
                                            <td style={{ padding: "6px" }}>
                                                <select
                                                    required
                                                    value={line.ProductID}
                                                    onChange={event => updateLine(
                                                        index,
                                                        "ProductID",
                                                        event.target.value
                                                    )}
                                                    style={{
                                                        ...inputStyle,
                                                        minWidth: "190px"
                                                    }}
                                                >
                                                    <option value="">Select product</option>
                                                    {lookups.products.map(item => (
                                                        <option
                                                            key={item.ProductID}
                                                            value={item.ProductID}
                                                        >
                                                            {item.ProductCode} — {item.ProductName}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td style={{
                                                padding: "6px",
                                                whiteSpace: "nowrap"
                                            }}>
                                                {product
                                                    ? lookups.units.find(unit =>
                                                        Number(unit.UnitID) === Number(product.UnitID)
                                                    )?.UnitName || `Unit ${product.UnitID}`
                                                    : "—"}
                                            </td>
                                            <td style={{ padding: "6px" }}>
                                                <input
                                                    required
                                                    type="number"
                                                    min="0.001"
                                                    step="0.001"
                                                    value={line.Quantity}
                                                    onChange={event => updateLine(
                                                        index,
                                                        "Quantity",
                                                        event.target.value
                                                    )}
                                                    style={{
                                                        ...inputStyle,
                                                        minWidth: "90px"
                                                    }}
                                                />
                                            </td>
                                            <td style={{ padding: "6px" }}>
                                                <input
                                                    required
                                                    type="number"
                                                    min="0"
                                                    step="0.0001"
                                                    value={line.UnitPrice}
                                                    onChange={event => updateLine(
                                                        index,
                                                        "UnitPrice",
                                                        event.target.value
                                                    )}
                                                    style={{
                                                        ...inputStyle,
                                                        minWidth: "110px"
                                                    }}
                                                />
                                            </td>

                                            <td style={{ padding: "6px" }}>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    value={line.DiscountAmount}
                                                    onChange={event => updateLine(
                                                        index,
                                                        "DiscountAmount",
                                                        event.target.value
                                                    )}
                                                    onWheel={event => event.currentTarget.blur()}
                                                    style={{
                                                        ...inputStyle,
                                                        minWidth: "110px",
                                                        appearance: "textfield",
                                                        MozAppearance: "textfield"
                                                    }}
                                                />
                                            </td>
                                            <td style={{ padding: "6px" }}>
                                                {product
                                                    ? `${Number(product.VATRate || 0)}%`
                                                    : "—"}
                                            </td>
                                            <td style={{
                                                padding: "6px",
                                                whiteSpace: "nowrap"
                                            }}>
                                                {money(calc.total)}
                                            </td>
                                            <td style={{ padding: "6px" }}>
                                                <button
                                                    type="button"
                                                    disabled={lines.length === 1}
                                                    onClick={() => setLines(current =>
                                                        current.filter((_, lineIndex) =>
                                                            lineIndex !== index
                                                        )
                                                    )}
                                                >
                                                    Remove
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <button
                        type="button"
                        onClick={() => setLines(current => [
                            ...current,
                            EMPTY_LINE()
                        ])}
                        style={{ marginTop: "10px", padding: "8px 12px" }}
                    >
                        + Add Item
                    </button>

                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                        gap: "14px",
                        marginTop: "20px"
                    }}>
                        <label>
                            Overall Discount (৳)
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={header.OverallDiscount}
                                onChange={event => updateHeader(
                                    "OverallDiscount",
                                    event.target.value
                                )}
                                style={inputStyle}
                            />
                        </label>

                        <label>
                            Remarks
                            <input
                                maxLength={500}
                                value={header.Remarks}
                                onChange={event => updateHeader(
                                    "Remarks",
                                    event.target.value
                                )}
                                style={inputStyle}
                            />
                        </label>
                    </div>

                    <div style={{
                        marginTop: "20px",
                        marginLeft: "auto",
                        maxWidth: "360px",
                        borderTop: "1px solid #e5e7eb",
                        paddingTop: "12px"
                    }}>
                        <p>Subtotal: <strong>৳ {money(calculations.subtotal)}</strong></p>
                        <p>Line Discounts: <strong>৳ {money(calculations.lineDiscount)}</strong></p>
                        <p>Overall Discount: <strong>৳ {money(calculations.overallDiscount)}</strong></p>
                        <p>VAT: <strong>৳ {money(calculations.vat)}</strong></p>
                        <h3>Net Amount: ৳ {money(calculations.net)}</h3>
                        <p style={{ color: "#64748b", fontSize: "13px" }}>
                            Other charges and payments are not included in this draft stage.
                        </p>
                    </div>

                    <div style={{
                        display: "flex",
                        gap: "10px",
                        flexWrap: "wrap"
                    }}>

                        <button
                            type="submit"
                            disabled={saving}
                            style={{
                                padding: "10px 16px",
                                background: "#166534",
                                color: "white",
                                border: "none",
                                borderRadius: "6px",
                                cursor: saving ? "wait" : "pointer"
                            }}
                        >
                            {saving
                                ? (editingDraftID ? "Updating..." : "Saving...")
                                : (editingDraftID ? "Update Draft" : "Save Draft")}
                        </button>

                        <button
                            type="button"
                            disabled={saving}
                            onClick={() => {
                                setShowForm(false);
                                setError("");
                            }}
                            style={{
                                padding: "10px 16px",
                                background: "#475569",
                                color: "white",
                                border: "none",
                                borderRadius: "6px"
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            {!loading && (
                <>
                    <section style={{
                        background: "#fff",
                        padding: "20px",
                        border: "1px solid #e5e7eb",
                        borderRadius: "10px",
                        overflowX: "auto"
                    }}>
                        <h2 style={{
                            color: "#111827",
                            fontSize: "22px",
                            fontWeight: 700,
                            marginBottom: "12px"
                        }}>
                            Purchase History
                        </h2>
                        <p>Total records: {purchases.length}</p>

                        <table style={{
                            width: "100%",
                            borderCollapse: "collapse"
                        }}>
                            <thead>
                                <tr>
                                    {[
                                        "Purchase No.",
                                        "Date",
                                        "Supplier",
                                        "Warehouse",
                                        "Net Amount (৳)",
                                        "Paid Amount (৳)",
                                        "Balance (৳)",
                                        "Status"
                                    ].map(heading => (
                                        <th key={heading} style={thStyle}>{heading}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {purchases.map(purchase => {
                                    const netAmount = Number(purchase.NetAmount || 0);
                                    const paidAmount = Number(purchase.PaidAmount || 0);

                                    return (
                                        <tr key={purchase.PurchaseID}>
                                            <td style={{ padding: "10px 8px" }}>
                                                {purchase.PurchaseNo}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {localDate(purchase.PurchaseDate)}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {purchase.SupplierName}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {purchase.WarehouseName}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {money(netAmount)}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {money(paidAmount)}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {money(netAmount - paidAmount)}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {purchase.IsPosted ? "Posted" : "Unposted"}
                                            </td>
                                        </tr>
                                    );
                                })}

                                {purchases.length === 0 && (
                                    <tr>
                                        <td colSpan={8} style={{ padding: "16px" }}>
                                            No purchases found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </section>

                    <section style={{
                        marginTop: "28px",
                        background: "white",
                        padding: "20px",
                        border: "1px solid #e5e7eb",
                        borderRadius: "10px",
                        overflowX: "auto"
                    }}>
                        <h2 style={{
                            marginTop: 0,
                            marginBottom: "16px",
                            color: "#111827",
                            fontSize: "22px"
                        }}>
                            Purchase Draft History
                        </h2>

                        {draftHistoryError && (
                            <p role="alert" style={{ color: "#b91c1c" }}>
                                {draftHistoryError}
                            </p>
                        )}

                        {!draftHistoryError && drafts.length === 0 && (
                            <p style={{ color: "#6b7280" }}>
                                No purchase drafts found.
                            </p>
                        )}

                        {drafts.length > 0 && (
                            <table style={{
                                width: "100%",
                                borderCollapse: "collapse",
                                textAlign: "left"
                            }}>
                                <thead>
                                    <tr style={{ background: "#f3f4f6" }}>
                                        {[
                                            "Draft No.",
                                            "Purchase Date",
                                            "Supplier",
                                            "Warehouse",
                                            "Net Amount (৳)",
                                            "Status",
                                            "Action"
                                        ].map(column => (
                                            <th key={column} style={thStyle}>
                                                {column}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {drafts.map(draft => (
                                        <tr key={draft.PurchaseDraftID}>
                                            <td style={{ padding: "10px 8px" }}>
                                                {draft.DraftNo}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {localDate(draft.PurchaseDate)}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {draft.SupplierName}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {draft.WarehouseName}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {money(draft.NetAmount)}
                                            </td>
                                            <td style={{ padding: "10px 8px" }}>
                                                {draft.Status}
                                            </td>
                                           <td style={{ padding: "10px 8px" }}>
                                                <button
                                                    type="button"
                                                    disabled={saving}
                                                    onClick={() => handleEditDraft(draft.PurchaseDraftID)}
                                                    style={{
                                                        padding: "7px 12px",
                                                        background: "#1d4ed8",
                                                        color: "white",
                                                        border: "none",
                                                        borderRadius: "5px",
                                                        cursor: saving ? "wait" : "pointer"
                                                    }}
                                                >
                                                    Edit Draft
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </section>
                </>
            )}
        </div>
    );
}
