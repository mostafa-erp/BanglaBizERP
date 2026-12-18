
import React, { useEffect, useState } from "react";

const API_URL = "http://localhost:5000/api";

export default function Customers() {
    const [customers, setCustomers] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editingCustomerID, setEditingCustomerID] = useState(null);

    const [form, setForm] = useState({
        CustomerCode: "",
        CustomerName: "",
        CustomerCategoryID: "",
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
    });

    function getSession() {
        try {
            return JSON.parse(
                sessionStorage.getItem("banglabiz_erp_session")
            );
        } catch {
            return null;
        }
    }

    async function loadCustomers() {
        setLoading(true);
        setError("");

        try {
            const session = getSession();

            if (!session?.token) {
                throw new Error("Your session has expired. Please log in again.");
            }

            const response = await fetch(`${API_URL}/customers`, {
                headers: {
                    Authorization: `Bearer ${session.token}`
                }
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to load customers.");
            }

            setCustomers(result.data || []);
        } catch (err) {
            setError(err.message || "Unable to load customers.");
        } finally {
            setLoading(false);
        }
    }

 async function loadCategories() {
    try {
        const session = getSession();

        if (!session?.token) {
            throw new Error("Your session has expired. Please log in again.");
        }

        const response = await fetch(`${API_URL}/customers/categories`, {
            headers: {
                Authorization: `Bearer ${session.token}`
            }
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to load categories.");
        }

        setCategories(result.data || []);
    } catch (err) {
        setError(err.message || "Unable to load categories.");
    }
 }

    useEffect(() => {
      loadCustomers();
      loadCategories();
    }, []);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value
        }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setSaving(true);
        setError("");

        try {
            const session = getSession();

            if (!session?.token) {
                throw new Error("Your session has expired. Please log in again.");
            }

            const payload = {
                ...form,
                CustomerCategoryID: form.CustomerCategoryID || null,
                CreditLimit: Number(form.CreditLimit || 0),
                OpeningBalance: Number(form.OpeningBalance || 0)
            };

            const isEditing = editingCustomerID !== null;

            const response = await fetch(
                   isEditing
                       ? `${API_URL}/customers/${editingCustomerID}`
                       : `${API_URL}/customers`,
                     {
                       method: isEditing ? "PUT" : "POST",
                       headers: {
                               "Content-Type": "application/json",
                        Authorization: `Bearer ${session.token}`
                      },
                         body: JSON.stringify(payload)
                     });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to create customer.");
            }

            setShowForm(false);
            setEditingCustomerID(null);
            setForm({
                CustomerCode: "",
                CustomerName: "",
                CustomerCategoryID: "",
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
            });

            await loadCustomers();
            alert(
                  isEditing
                ? "Customer updated successfully."
                : "Customer created successfully."
               );
        } catch (err) {
            setError(err.message || "Unable to create customer.");
        } finally {
            setSaving(false);
        }
    }

    const filteredCustomers = customers.filter(customer => {
        const term = search.trim().toLowerCase();

        return (
            !term ||
            [
                customer.CustomerCode,
                customer.CustomerName,
                customer.ContactPerson,
                customer.Phone,
                customer.Mobile,
                customer.Email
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
                        Customer Management
                    </h1>
                    <p style={{ margin: 0, color: "#6b7280" }}>
                        Manage your customers and their account information.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setError("");
                        setShowForm(previous => !previous);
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
                    {showForm ? "Close Form" : "+ Add Customer"}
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
                        {editingCustomerID !== null ? "Edit Customer" : "Add New Customer"}
                    </h2>

                    <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                        gap: "14px"
                    }}>
                        {[
                            ["CustomerCode", "Customer Code", true],
                            ["CustomerName", "Customer Name", true],
                            ["ContactPerson", "Contact Person"],
                            ["Phone", "Phone"],
                            ["Mobile", "Mobile"],
                            ["Email", "Email"],
                            ["City", "City"],
                            ["District", "District"],
                            ["BIN", "BIN"],
                            ["TIN", "TIN"]
                        ].map(([name, label, required]) => (
                            <div key={name} style={fieldStyle}>
                                <label style={labelStyle}>
                                    {label}{required ? " *" : ""}
                                </label>
                                <input
                                    style={inputStyle}
                                    name={name}
                                    value={form[name]}
                                    onChange={handleChange}
                                    required={Boolean(required)}
                                    maxLength={{
                                        CustomerCode: 30,
                                        CustomerName: 200,
                                        ContactPerson: 150,
                                        Phone: 30,
                                        Mobile: 30,
                                        Email: 150,
                                        City: 100,
                                        District: 100,
                                        BIN: 50,
                                        TIN: 50
                                    }[name]}
                                />
                            </div>
                        ))}

                        <div style={fieldStyle}>
                            <label style={labelStyle}>Credit Limit</label>
                            <input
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
                            <label style={labelStyle}>Opening Balance</label>
                            <input
                                style={inputStyle}
                                type="number"
                                name="OpeningBalance"
                                min="0"
                                step="0.01"
                                value={form.OpeningBalance}
                                onChange={handleChange}
                            />
                        </div>

                        <div style={fieldStyle}>
                            <label style={labelStyle}>Balance Type</label>
                            <select
                                style={inputStyle}
                                name="OpeningBalanceType"
                                value={form.OpeningBalanceType}
                                onChange={handleChange}
                            >
                                <option value="D">Debit (Receivable)</option>
                                <option value="C">Credit (Advance)</option>
                            </select>
                        </div>


                            <div style={{ marginBottom: "16px" }}>
                                <label
                                  htmlFor="CustomerCategoryID"
                                  style={{
                                    display: "block",
                                    marginBottom: "6px",
                                    fontWeight: "600"
                                 }}
                                >
                                    Customer Category
                                </label>

                               <select
                                id="CustomerCategoryID"
                                name="CustomerCategoryID"
                                 value={form.CustomerCategoryID}
                                 onChange={(e) =>
                                  setForm({
                                           ...form,
                                   CustomerCategoryID: e.target.value
                                  })
                                 }
                                style={{
                                  width: "100%",
                                  padding: "10px",
                                  border: "1px solid #ccc",
                                  borderRadius: "6px"
                                 }}
                                >
                                <option value="">Select Customer Category</option>

                                  {categories.map((category) => (
                                <option
                                   key={category.CustomerCategoryID}
                                   value={category.CustomerCategoryID}
                                 >
                                    {category.CategoryName}
                                 </option>
                                 ))}
                                </select>
                             </div>
                       </div>
                    <div style={fieldStyle}>
                        <label style={labelStyle}>Address</label>
                        <textarea
                            style={inputStyle}
                            name="Address"
                            value={form.Address}
                            onChange={handleChange}
                            maxLength={500}
                            rows={3}
                        />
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
                                padding: "11px 20px",
                                background: "#16a34a",
                                color: "white",
                                border: 0,
                                borderRadius: "6px",
                                cursor: saving ? "wait" : "pointer"
                            }}
                        >
                            {saving ? "Saving..." : "Save Customer"}
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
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
                        Active Customers Loaded
                    </div>
                    <div style={{ fontSize: "25px", fontWeight: 700 }}>
                        {customers.length}
                    </div>
                </div>

                <input
                    style={{
                        ...inputStyle,
                        flex: "2",
                        minWidth: "220px",
                        alignSelf: "center"
                    }}
                    placeholder="Search code, name, phone or email..."
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                />


<button
    type="button"
    onClick={loadCustomers}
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
                    minWidth: "750px"
                }}>

<thead>
    <tr style={{ background: "#f3f4f6", textAlign: "left" }}>
        {[
            "Customer Code",
            "Customer Name",
            "Customer Category",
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
            <td colSpan="7" style={{ padding: "24px", textAlign: "center" }}>
                Loading customers...
            </td>
        </tr>
    ) : filteredCustomers.length === 0 ? (
        <tr>
            <td colSpan="7" style={{ padding: "24px", textAlign: "center" }}>
                No customers found.
            </td>
        </tr>
    ) : (
        filteredCustomers.map(customer => (
            <tr key={customer.CustomerID}>
                <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                    {customer.CustomerCode}
                </td>

                <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb", fontWeight: 600 }}>
                    {customer.CustomerName}
                </td>

                <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                    {customer.CategoryName || "—"}
                </td>

                <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                    {customer.ContactPerson || "—"}
                </td>

                <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                    {customer.Mobile || customer.Phone || "—"}
                </td>

                <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                    {customer.Email || "—"}
                </td>

                <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb", textAlign: "right" }}>
                    {Number(customer.CreditLimit || 0).toLocaleString("en-BD", {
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
        onClick={() => {
            setError("");
            setEditingCustomerID(customer.CustomerID);
            setForm({
                CustomerCode: customer.CustomerCode || "",
                CustomerName: customer.CustomerName || "",
                CustomerCategoryID: customer.CustomerCategoryID == null
                    ? ""
                    : String(customer.CustomerCategoryID),
                ContactPerson: customer.ContactPerson || "",
                Phone: customer.Phone || "",
                Mobile: customer.Mobile || "",
                Email: customer.Email || "",
                Address: customer.Address || "",
                City: customer.City || "",
                District: customer.District || "",
                BIN: customer.BIN || "",
                TIN: customer.TIN || "",
                CreditLimit: String(customer.CreditLimit ?? 0),
                OpeningBalance: String(customer.OpeningBalance ?? 0),
                OpeningBalanceType: customer.OpeningBalanceType || "D"
            });
            setShowForm(true);
        }}
        style={{
            padding: "7px 12px",
            background: "#2563eb",
            color: "white",
            border: 0,
            borderRadius: "5px",
            cursor: "pointer"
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
