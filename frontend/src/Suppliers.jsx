
import React, { useEffect, useState } from "react";

const API_URL = "http://localhost:5000/api";

const emptyForm = {
    SupplierCode: "",
    SupplierName: "",
    SupplierCategoryID: "",
    ContactPerson: "",
    Phone: "",
    Mobile: "",
    Email: "",
    Address: "",
    City: "",
    District: "",
    BIN: "",
    TIN: "",
    CreditLimit: "0",
    OpeningBalance: "0",
    OpeningBalanceType: "D"
};

export default function Suppliers() {
    const [suppliers, setSuppliers] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editingSupplierID, setEditingSupplierID] = useState(null);
    const [form, setForm] = useState({ ...emptyForm });

    function getSession() {
        try {
            return JSON.parse(
                sessionStorage.getItem("banglabiz_erp_session")
            );
        } catch {
            return null;
        }
    }

    async function requestJSON(path, options = {}) {
        const session = getSession();

        if (!session?.token) {
            throw new Error("Your session has expired. Please log in again.");
        }

        const response = await fetch(`${API_URL}${path}`, {
            ...options,
            headers: {
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                Authorization: `Bearer ${session.token}`,
                ...options.headers
            }
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "The request could not be completed.");
        }

        return result;
    }

    async function loadSuppliers() {
        setLoading(true);
        setError("");

        try {
            const result = await requestJSON("/suppliers");
            setSuppliers(result.data || []);
        } catch (err) {
            setError(err.message || "Unable to load suppliers.");
        } finally {
            setLoading(false);
        }
    }

    async function loadCategories() {
        try {
            const result = await requestJSON("/suppliers/categories");
            setCategories(result.data || []);
        } catch (err) {
            setError(err.message || "Unable to load supplier categories.");
        }
    }

    useEffect(() => {
        loadSuppliers();
        loadCategories();
    }, []);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value
        }));
    }

    function resetForm() {
        setForm({ ...emptyForm });
        setEditingSupplierID(null);
        setShowForm(false);
    }

    function startEdit(supplier) {
        setError("");
        setForm({
            SupplierCode: supplier.SupplierCode || "",
            SupplierName: supplier.SupplierName || "",
            SupplierCategoryID: supplier.SupplierCategoryID == null
                ? ""
                : String(supplier.SupplierCategoryID),
            ContactPerson: supplier.ContactPerson || "",
            Phone: supplier.Phone || "",
            Mobile: supplier.Mobile || "",
            Email: supplier.Email || "",
            Address: supplier.Address || "",
            City: supplier.City || "",
            District: supplier.District || "",
            BIN: supplier.BIN || "",
            TIN: supplier.TIN || "",
            CreditLimit: String(supplier.CreditLimit ?? 0),
            OpeningBalance: String(supplier.OpeningBalance ?? 0),
            OpeningBalanceType: supplier.OpeningBalanceType || "D"
        });
        setEditingSupplierID(supplier.SupplierID);
        setShowForm(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setSaving(true);
        setError("");

        try {
            const payload = {
                ...form,
                SupplierCategoryID: form.SupplierCategoryID || null,
                CreditLimit: Number(form.CreditLimit || 0),
                OpeningBalance: Number(form.OpeningBalance || 0)
            };

            const isEditing = editingSupplierID !== null;

            await requestJSON(
                isEditing
                    ? `/suppliers/${editingSupplierID}`
                    : "/suppliers",
                {
                    method: isEditing ? "PUT" : "POST",
                    body: JSON.stringify(payload)
                }
            );

            resetForm();
            await loadSuppliers();

            alert(
                isEditing
                    ? "Supplier updated successfully."
                    : "Supplier created successfully."
            );
        } catch (err) {
            setError(err.message || "Unable to save supplier.");
        } finally {
            setSaving(false);
        }
    }

    const filteredSuppliers = suppliers.filter(supplier => {
        const term = search.trim().toLowerCase();

        return (
            !term ||
            [
                supplier.SupplierCode,
                supplier.SupplierName,
                supplier.CategoryName,
                supplier.ContactPerson,
                supplier.Phone,
                supplier.Mobile,
                supplier.Email
            ].some(value =>
                String(value || "").toLowerCase().includes(term)
            )
        );
    });

    const inputStyle = {
        width: "100%",
        boxSizing: "border-box",
        padding: "10px",
        border: "1px solid #d1d5db",
        borderRadius: "6px",
        fontSize: "14px"
    };

    const labelStyle = {
        display: "block",
        fontSize: "13px",
        fontWeight: 600,
        marginBottom: "6px"
    };

    const fieldStyle = { marginBottom: "14px" };

    return (
        <div style={{ padding: "24px", color: "#1f2937" }}>
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "22px"
            }}>
                <div>
                    <h1 style={{ margin: "0 0 6px",color: "#6b7280", fontSize: "26px" }}>
                        Supplier Management
                    </h1>
                    <p style={{ margin: 0, color: "#6b7280" }}>
                        Manage suppliers, contact details and account balances.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setError("");
                        if (showForm) {
                            resetForm();
                        } else {
                            setForm({ ...emptyForm });
                            setEditingSupplierID(null);
                            setShowForm(true);
                        }
                    }}
                    style={{
                        padding: "11px 18px",
                        border: 0,
                        borderRadius: "6px",
                        background: "#2563eb",
                        color: "white",
                        fontWeight: 600,
                        cursor: "pointer"
                    }}
                >
                    {showForm ? "Close Form" : "+ Add Supplier"}
                </button>
            </div>

            {error && (
                <div style={{
                    padding: "12px",
                    marginBottom: "16px",
                    background: "#fef2f2",
                    color: "#b91c1c",
                    borderRadius: "6px"
                }}>
                    {error}
                </div>
            )}

            {showForm && (
                <form
                    onSubmit={handleSubmit}
                    style={{
                        background: "white",
                        padding: "22px",
                        border: "1px solid #e5e7eb",
                        borderRadius: "10px",
                        marginBottom: "24px"
                    }}
                >
                    <h2 style={{ marginTop: 0 }}>
                        {editingSupplierID !== null ? "Edit Supplier" : "Add New Supplier"}
                    </h2>

                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                        gap: "14px"
                    }}>
                        {[
                            ["SupplierCode", "Supplier Code", true, 30],
                            ["SupplierName", "Supplier Name", true, 200],
                            ["ContactPerson", "Contact Person", false, 150],
                            ["Phone", "Phone", false, 30],
                            ["Mobile", "Mobile", false, 30],
                            ["Email", "Email", false, 150],
                            ["City", "City", false, 100],
                            ["District", "District", false, 100],
                            ["BIN", "BIN", false, 50],
                            ["TIN", "TIN", false, 50]
                        ].map(([name, label, required, maxLength]) => (
                            <div key={name} style={fieldStyle}>
                                <label htmlFor={name} style={labelStyle}>
                                    {label}{required ? " *" : ""}
                                </label>
                                <input
                                    id={name}
                                    style={inputStyle}
                                    name={name}
                                    value={form[name]}
                                    onChange={handleChange}
                                    required={required}
                                    maxLength={maxLength}
                                />
                            </div>
                        ))}

                        <div style={fieldStyle}>
                            <label htmlFor="SupplierCategoryID" style={labelStyle}>
                                Supplier Category
                            </label>
                            <select
                                id="SupplierCategoryID"
                                name="SupplierCategoryID"
                                value={form.SupplierCategoryID}
                                onChange={handleChange}
                                style={inputStyle}
                            >
                                <option value="">Select Supplier Category</option>
                                {categories.map(category => (
                                    <option
                                        key={category.SupplierCategoryID}
                                        value={category.SupplierCategoryID}
                                    >
                                        {category.CategoryName}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div style={fieldStyle}>
                            <label htmlFor="CreditLimit" style={labelStyle}>
                                Credit Limit
                            </label>
                            <input
                                id="CreditLimit"
                                style={inputStyle}
                                type="number"
                                name="CreditLimit"
                                min="0"
                                step="0.01"
                                value={form.CreditLimit}
                                onChange={handleChange}
                            />
                        </div>

                        <div style={fieldStyle}>
                            <label htmlFor="OpeningBalance" style={labelStyle}>
                                Opening Balance
                            </label>
                            <input
                                id="OpeningBalance"
                                style={inputStyle}
                                type="number"
                                name="OpeningBalance"
                                step="0.01"
                                value={form.OpeningBalance}
                                onChange={handleChange}
                            />
                        </div>

                        <div style={fieldStyle}>
                            <label htmlFor="OpeningBalanceType" style={labelStyle}>
                                Balance Type
                            </label>
                            <select
                                id="OpeningBalanceType"
                                name="OpeningBalanceType"
                                value={form.OpeningBalanceType}
                                onChange={handleChange}
                                style={inputStyle}
                            >
                                <option value="D">Debit (Advance)</option>
                                <option value="C">Credit (Payable)</option>
                            </select>
                        </div>
                    </div>

                    <div style={fieldStyle}>
                        <label htmlFor="Address" style={labelStyle}>Address</label>
                        <textarea
                            id="Address"
                            style={inputStyle}
                            name="Address"
                            value={form.Address}
                            onChange={handleChange}
                            maxLength={500}
                            rows={3}
                        />
                    </div>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                        <button
                            type="submit"
                            disabled={saving}
                            style={{
                                padding: "11px 20px",
                                background: "#16a34a",
                                color: "white",
                                border: 0,
                                borderRadius: "6px",
                                cursor: saving ? "wait" : "pointer",
                                fontWeight: 600
                            }}
                        >
                            {saving
                                ? "Saving..."
                                : editingSupplierID !== null
                                    ? "Update Supplier"
                                    : "Save Supplier"}
                        </button>

                        <button
                            type="button"
                            onClick={resetForm}
                            style={{
                                padding: "11px 20px",
                                background: "#16a34a",
                                color: "white",
                                border: 0,
                                borderRadius: "6px",
                                cursor: saving ? "wait" : "pointer",
                                fontWeight: 600
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}

            <div style={{
                display: "flex",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "16px"
            }}>
                <div style={{
                    flex: "1",
                    minWidth: "180px",
                    padding: "16px",
                    border: "1px solid #e5e7eb",
                    borderRadius: "8px",
                    background: "white"
                }}>
                    <div style={{ color: "#6b7280", fontSize: "13px" }}>
                        Active Suppliers Loaded
                    </div>
                    <div style={{ fontSize: "25px", fontWeight: 700 }}>
                        {suppliers.length}
                    </div>
                </div>

                <input
                    style={{
                        ...inputStyle,
                        flex: "2",
                        minWidth: "220px",
                        color: "white",
                        alignSelf: "center"
                    }}
                    placeholder="Search code, name, category, phone or email..."
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                />

                <button
                    type="button"
                    onClick={() => {
                        loadSuppliers();
                        loadCategories();
                    }}
                    style={{
                        padding: "10px 16px",
                        border: "1px solid #1d4ed8",
                        borderRadius: "6px",
                        background: "#2563eb",
                        color: "#ffffff",
                        fontWeight: "bold",
                        cursor: "pointer"
                    }}
                >
                    Refresh
                </button>
            </div>

            <div style={{
                overflowX: "auto",
                background: "white",
                border: "1px solid #e5e7eb",
                borderRadius: "8px"
            }}>
                <table style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "13px",
                    minWidth: "950px"
                }}>
                    <thead>
                        <tr style={{ background: "#f3f4f6", textAlign: "left" }}>
                            {[
                                "Supplier Code",
                                "Supplier Name",
                                "Supplier Category",
                                "Contact Person",
                                "Phone / Mobile",
                                "Email",
                                "Credit Limit",
                                "Actions"
                            ].map(title => (
                                <th key={title} style={{
                                    padding: "13px",
                                    borderBottom: "1px solid #e5e7eb"
                                }}>
                                    {title}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={8} style={{ padding: "24px", textAlign: "center" }}>
                                    Loading suppliers...
                                </td>
                            </tr>
                        ) : filteredSuppliers.length === 0 ? (
                            <tr>
                                <td colSpan={8} style={{ padding: "24px", textAlign: "center" }}>
                                    {search ? "No matching suppliers found." : "No active suppliers found."}
                                </td>
                            </tr>
                        ) : (
                            filteredSuppliers.map(supplier => (
                                <tr key={supplier.SupplierID}>
                                    {[
                                        supplier.SupplierCode,
                                        supplier.SupplierName,
                                        supplier.CategoryName || "—",
                                        supplier.ContactPerson || "—",
                                        [supplier.Phone, supplier.Mobile].filter(Boolean).join(" / ") || "—",
                                        supplier.Email || "—"
                                    ].map((value, index) => (
                                        <td key={index} style={{
                                            padding: "13px",
                                            borderBottom: "1px solid #e5e7eb"
                                        }}>
                                            {value}
                                        </td>
                                    ))}

                                    <td style={{
                                        padding: "13px",
                                        borderBottom: "1px solid #e5e7eb"
                                    }}>
                                        {Number(supplier.CreditLimit || 0).toLocaleString(undefined, {
                                            minimumFractionDigits: 2,
                                            maximumFractionDigits: 2
                                        })}
                                    </td>

                                    <td style={{
                                        padding: "13px",
                                        borderBottom: "1px solid #e5e7eb"
                                    }}>
                                        <button
                                            type="button"
                                            onClick={() => startEdit(supplier)}
                                            style={{
                                                padding: "7px 12px",
                                                background: "#2563eb",
                                                color: "white",
                                                border: 0,
                                                borderRadius: "5px",
                                                cursor: "pointer",
                                                fontWeight: 600
                                            }}
                                        >
                                            Edit
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
