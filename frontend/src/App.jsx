import "./App.css";
import React, { useEffect, useState } from "react";
import axios from "axios";

import {
  LayoutDashboard,
  BriefcaseBusiness,
  Users,
  Layers,
  Target,
  Wallet,
  Lightbulb,
  RefreshCw,
  Bell,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Activity,
  Menu,
  X,
  Search,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const API = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\\/+$/, "");

// Attach the saved access token to every protected API request.
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem("keera_access_token");
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const currency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const numberFormat = (value) =>
  new Intl.NumberFormat("en-IN").format(Number(value) || 0);

const percentage = (value) =>
  `${Number(value || 0).toFixed(2)}%`;

const navigation = [
  { label: "Business Overview", icon: LayoutDashboard },
  { label: "Project Profitability", icon: BriefcaseBusiness },
  { label: "Client Intelligence", icon: Users },
  { label: "Enquiry Management", icon: Search },
  { label: "Service Performance", icon: Layers },
  { label: "Sales Pipeline", icon: Target },
  { label: "Cost Analysis", icon: Wallet },
  { label: "Smart Insights", icon: Lightbulb },
  { label: "Negotiation", icon: Target },
  { label: "Quotations", icon: BriefcaseBusiness },
  { label: "Deal Closing", icon: CheckCircle2 },
  { label: "Business Forecasting", icon: TrendingUp },
  { label: "Management Reports", icon: Activity },
];

function MetricCard({ title, value, subtitle, icon: Icon, type }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <div>
          <p className="metric-label">{title}</p>
          <h2 className="metric-value">{value}</h2>
          <p className="metric-subtitle">{subtitle}</p>
        </div>

        <div className={`metric-icon ${type || ""}`}>
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

function Panel({ title, subtitle, children, action }) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>

        {action}
      </div>

      {children}
    </section>
  );
}

function EmptyState({ message = "No data available yet." }) {
  return <div className="empty-state">{message}</div>;
}

function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

const [receivedEnquiries, setReceivedEnquiries] = useState([]);
const [showReceivedEnquiries, setShowReceivedEnquiries] = useState(false);
const [enquiryActionLoading, setEnquiryActionLoading] = useState(null);
  const [activeView, setActiveView] = useState("Business Overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [overview, setOverview] = useState({});
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);

  const [showClientForm, setShowClientForm] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [clientSearch, setClientSearch] = useState("");

  const [clientForm, setClientForm] = useState({
    client_name: "",
    company_name: "",
    email: "",
    phone: "",
    industry: "",
    region: "",
  });

  const [regions, setRegions] = useState([]);
  const [pipeline, setPipeline] = useState([]);
  const [costs, setCosts] = useState([]);
const [insights, setInsights] = useState([]);
const [trends, setTrends] = useState([]);
const [summary, setSummary] = useState({});

// New end-to-end workflow modules
const [negotiations, setNegotiations] = useState([]);
const [quotations, setQuotations] = useState([]);
const [forecastData, setForecastData] = useState({ history: [] });
const [managementReport, setManagementReport] = useState(null);
const [expenseEntries, setExpenseEntries] = useState([]);
const [costAnalyses, setCostAnalyses] = useState([]);
const [costProjectId, setCostProjectId] = useState("");
const [costBudget, setCostBudget] = useState("");
const [costItems, setCostItems] = useState([{category:"Employee",description:"",amount:""}]);
const [costOpenCategory, setCostOpenCategory] = useState("Employee");
const [costRecommendation, setCostRecommendation] = useState(null);
const [expenseForm, setExpenseForm] = useState({ category: "Operational", description: "", amount: "", expense_date: new Date().toISOString().slice(0,10), project_id: "", notes: "" });
const [reportMonth, setReportMonth] = useState(String(new Date().getMonth()+1));
const [reportYear, setReportYear] = useState(String(new Date().getFullYear()));
const [workflowLoading, setWorkflowLoading] = useState(false);
const [negotiationForm, setNegotiationForm] = useState({
  enquiry_id: "", offer_amount: "", discount_percent: "0",
  counter_amount: "", notes: "", status: "Open",
});
const [quotationForm, setQuotationForm] = useState({
  enquiry_id: "", quoted_amount: "", discount_percent: "0", tax_percent: "0",
  valid_until: "", terms: "", items: [{ description: "", quantity: "1", unit_price: "" }],
});

// ==========================================
// UPDATE SALES PIPELINE STAGE
// ==========================================

const updatePipelineStage = async (enquiryId, newStage) => {
  try {
    await axios.put(
      `${API}/api/sales-pipeline/${enquiryId}/stage`,
      null,
      {
        params: {
          stage: newStage,
        },
      }
    );

    setPipeline((prev) =>
      prev.map((item) =>
        item.enquiry_id === enquiryId
          ? { ...item, pipeline_stage: newStage }
          : item
      )
    );

  } catch (error) {
    console.error("Failed to update pipeline stage:", error);
    alert("Failed to update deal stage. Please try again.");
  }
};
  // ==========================================
  // ENQUIRY MANAGEMENT STATES
  // ==========================================

  const [enquiries, setEnquiries] = useState([]);
  const [enquiryTab, setEnquiryTab] = useState("received");
  const [showEnquiryForm, setShowEnquiryForm] = useState(false);
  const [editingEnquiry, setEditingEnquiry] = useState(null);
  const [enquirySearch, setEnquirySearch] = useState("");
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState("All");

  const [enquiryForm, setEnquiryForm] = useState({
    client_id: "",
    service_id: "",
    enquiry_title: "",
    description: "",
    expected_budget: "",
    enquiry_date: new Date().toISOString().split("T")[0],
    status: "New",
    source: "",
  });

  // ==========================================
  // FETCH DASHBOARD DATA
  // ==========================================

  const fetchDashboardData = async () => {
    await fetchReceivedEnquiries();
    setLoading(true);
    setError("");

    try {
      const endpoints = [
        "/api/profitability",
        "/api/project-profitability",
        "/api/client-profitability",
        "/api/service-profitability",
        "/api/regional-profitability",
        "/api/sales-pipeline",
        "/api/cost-breakdown",
        "/api/profitability-insights",
        "/api/sales-trends",
        "/api/dashboard-summary",
      ];

      const responses = await Promise.all(
        endpoints.map((endpoint) => axios.get(`${API}${endpoint}`))
      );

      setOverview(responses[0].data || {});
      setProjects(responses[1].data || []);
      setClients(responses[2].data || []);
      setServices(responses[3].data || []);
      setRegions(responses[4].data || []);
      setPipeline(responses[5].data || []);
      setCosts(responses[6].data || []);
      setInsights(responses[7].data || []);
      setTrends(responses[8].data || []);
      setSummary(responses[9].data || {});
    } catch (err) {
      console.error("Dashboard loading error:", err);

      setError(
        "Unable to load dashboard data. Please check that your backend server is running."
      );
    } finally {
      setLoading(false);
    }
  };


// ==========================================
// FETCH RECEIVED ENQUIRIES
// ==========================================

const fetchReceivedEnquiries = async () => {
  try {
    const response = await axios.get(`${API}/api/enquiries/received`);
    setReceivedEnquiries(response.data);
  } catch (error) {
    console.error("Error fetching received enquiries:", error);
  }
};
// ==========================================
// APPROVE RECEIVED ENQUIRY
// ==========================================

const handleApproveEnquiry = async (enquiryId) => {
  try {
    setEnquiryActionLoading(enquiryId);

    await axios.patch(
      `${API}/api/enquiries/${enquiryId}/approve`
    );

    await fetchReceivedEnquiries();
    await fetchEnquiries();

  } catch (error) {
    console.error("Approve enquiry error:", error);

    alert(
      error.response?.data?.detail || "Failed to approve enquiry."
    );
  } finally {
    setEnquiryActionLoading(null);
  }
};
// ==========================================
// DECLINE RECEIVED ENQUIRY
// ==========================================

const handleDeclineEnquiry = async (enquiryId) => {
  const confirmDecline = window.confirm(
    "Are you sure you want to decline this enquiry?"
  );

  if (!confirmDecline) return;

  try {
    setEnquiryActionLoading(enquiryId);

    await axios.patch(
      `${API}/api/enquiries/${enquiryId}/decline`
    );

    await fetchReceivedEnquiries();
    await fetchEnquiries();

  } catch (error) {
    console.error("Decline enquiry error:", error);

    alert(
      error.response?.data?.detail || "Failed to decline enquiry."
    );
  } finally {
    setEnquiryActionLoading(null);
  }
};
  const fetchEnquiries = async () => {
    try {
      const response = await axios.get(`${API}/api/enquiries`);
      setEnquiries(response.data || []);
    } catch (err) {
      console.error("Enquiry loading error:", err);
    }
  };

  // Verify an existing session before loading any protected dashboard data.
  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem("keera_access_token");
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const response = await axios.get(`${API}/api/auth/me`);
        setAuthUser(response.data);
        localStorage.setItem("keera_user", JSON.stringify(response.data));
      } catch (err) {
        localStorage.removeItem("keera_access_token");
        localStorage.removeItem("keera_user");
      } finally {
        setAuthChecking(false);
      }
    };
    verifySession();
  }, []);

  useEffect(() => {
    if (!authUser) return;
    fetchDashboardData();
    fetchEnquiries();
    fetchWorkflowData();
  }, [authUser]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const response = await axios.post(`${API}/api/auth/login`, {
        email: loginEmail.trim(),
        password: loginPassword,
      });
      const { access_token, user } = response.data || {};
      if (!access_token || !user) throw new Error("The server did not return a valid login session.");
      localStorage.setItem("keera_access_token", access_token);
      localStorage.setItem("keera_user", JSON.stringify(user));
      setAuthUser(user);
      setLoginPassword("");
    } catch (err) {
      setLoginError(err.response?.data?.detail || err.message || "Login failed. Check your email and password.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("keera_access_token");
    localStorage.removeItem("keera_user");
    setAuthUser(null);
    setOverview({});
    setProjects([]);
    setClients([]);
    setServices([]);
    setEnquiries([]);
    setReceivedEnquiries([]);
    setPipeline([]);
    setNegotiations([]);
    setQuotations([]);
    setLoading(true);
    setError("");
  };

  // ==========================================
  // CLIENT MANAGEMENT FUNCTIONS
  // ==========================================

  const handleClientInput = (e) => {
    const { name, value } = e.target;

    setClientForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const resetClientForm = () => {
    setClientForm({
      client_name: "",
      company_name: "",
      email: "",
      phone: "",
      industry: "",
      region: "",
    });

    setEditingClient(null);
  };

  const handleSaveClient = async (e) => {
    e.preventDefault();

    try {
      if (editingClient) {
        await axios.put(
          `${API}/api/clients/${editingClient.client_id}`,
          clientForm
        );

        alert("Client updated successfully!");
      } else {
        await axios.post(`${API}/api/clients`, clientForm);

        alert("Client added successfully!");
      }

      setShowClientForm(false);
      resetClientForm();

      await fetchDashboardData();
    } catch (err) {
      console.error("Client save error:", err);

      alert(
        err.response?.data?.detail ||
        "Unable to save client."
      );
    }
  };

  const handleEditClient = (client) => {
    setEditingClient(client);

    setClientForm({
      client_name: client.client_name || "",
      company_name: client.company_name || "",
      email: client.email || "",
      phone: client.phone || "",
      industry: client.industry || "",
      region: client.region || "",
    });

    setShowClientForm(true);
  };

  const handleDeleteClient = async (clientId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this client?"
    );

    if (!confirmed) return;

    try {
      await axios.delete(`${API}/api/clients/${clientId}`);

      alert("Client deleted successfully!");

      await fetchDashboardData();
    } catch (err) {
      console.error("Client delete error:", err);

      alert(
        err.response?.data?.detail ||
        "Unable to delete client. It may have related records."
      );
    }
  };

  // ==========================================
  // ENQUIRY MANAGEMENT FUNCTIONS
  // ==========================================

  const handleEnquiryInput = (e) => {
    const { name, value } = e.target;

    setEnquiryForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const resetEnquiryForm = () => {
    setEnquiryForm({
      client_id: "",
      service_id: "",
      enquiry_title: "",
      description: "",
      expected_budget: "",
      enquiry_date: new Date().toISOString().split("T")[0],
      status: "New",
      source: "",
    });

    setEditingEnquiry(null);
  };

  const handleSaveEnquiry = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        ...enquiryForm,
        client_id: enquiryForm.client_id || null,
        service_id: enquiryForm.service_id || null,
        expected_budget: enquiryForm.expected_budget || null,
      };

      if (editingEnquiry) {
        await axios.put(
          `${API}/api/enquiries/${editingEnquiry.enquiry_id}`,
          payload
        );

        alert("Enquiry updated successfully!");
      } else {
        await axios.post(`${API}/api/enquiries`, payload);

        alert("Enquiry added successfully!");
      }

      setShowEnquiryForm(false);
      resetEnquiryForm();

      await fetchEnquiries();
      await fetchDashboardData();
    } catch (err) {
      console.error("Enquiry save error:", err);

      alert(
        err.response?.data?.detail ||
        "Unable to save enquiry."
      );
    }
  };

  const handleEditEnquiry = (enquiry) => {
    setEditingEnquiry(enquiry);

    setEnquiryForm({
      client_id: enquiry.client_id || "",
      service_id: enquiry.service_id || "",
      enquiry_title: enquiry.enquiry_title || "",
      description: enquiry.description || "",
      expected_budget: enquiry.expected_budget ?? "",
      enquiry_date: enquiry.enquiry_date
        ? String(enquiry.enquiry_date).split("T")[0]
        : "",
      status: enquiry.status || "New",
      source: enquiry.source || "",
    });

    setShowEnquiryForm(true);
  };

  const handleDeleteEnquiry = async (enquiryId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this enquiry?"
    );

    if (!confirmed) return;

    try {
      await axios.delete(`${API}/api/enquiries/${enquiryId}`);

      alert("Enquiry deleted successfully!");

      await fetchEnquiries();
      await fetchDashboardData();
    } catch (err) {
      console.error("Enquiry delete error:", err);

      alert(
        err.response?.data?.detail ||
        "Unable to delete enquiry. It may have related quotations or negotiations."
      );
    }
  };
  const handleReceivedStatus = async (enquiryId, receivedStatus) => {
  try {
    await axios.patch(
      `${API}/api/enquiries/${enquiryId}/received-status`,
      { received_status: receivedStatus }
    );

    await fetchEnquiries();
  } catch (err) {
    console.error("Received status update error:", err);

    alert(
      err.response?.data?.detail ||
      "Unable to update received enquiry status."
    );
  }
};

  // ==========================================
  // NEW WORKFLOW MODULES: DATA + ACTIONS
  // ==========================================

  const fetchWorkflowData = async () => {
    setWorkflowLoading(true);
    try {
      const [negotiationResult, quotationResult, forecastResult, reportResult, expenseResult] =
        await Promise.allSettled([
          axios.get(`${API}/api/negotiations`),
          axios.get(`${API}/api/quotations`),
          axios.get(`${API}/api/business-forecast`),
          axios.get(`${API}/api/management-report`),
          axios.get(`${API}/api/expenses`),
        ]);
      if (negotiationResult.status === "fulfilled") setNegotiations(negotiationResult.value.data || []);
      if (quotationResult.status === "fulfilled") setQuotations(quotationResult.value.data || []);
      if (forecastResult.status === "fulfilled") setForecastData(forecastResult.value.data || { history: [] });
      if (reportResult.status === "fulfilled") setManagementReport(reportResult.value.data || null);
      if (expenseResult.status === "fulfilled") setExpenseEntries(expenseResult.value.data || []);
      try { const analyses = await axios.get(`${API}/api/project-cost-analyses`); setCostAnalyses(analyses.data || []); } catch (e) { console.warn("Cost analysis history unavailable", e); }
    } catch (err) {
      console.error("Workflow data loading error:", err);
    } finally {
      setWorkflowLoading(false);
    }
  };

  const saveNegotiation = async (event) => {
    event.preventDefault();
    try {
      await axios.post(`${API}/api/negotiations`, {
        ...negotiationForm,
        enquiry_id: Number(negotiationForm.enquiry_id),
        offer_amount: Number(negotiationForm.offer_amount),
        discount_percent: Number(negotiationForm.discount_percent || 0),
        counter_amount: negotiationForm.counter_amount === "" ? null : Number(negotiationForm.counter_amount),
      });
      alert("Negotiation saved successfully.");
      setNegotiationForm({ enquiry_id: "", offer_amount: "", discount_percent: "0", counter_amount: "", notes: "", status: "Open" });
      await Promise.all([fetchWorkflowData(), fetchDashboardData()]);
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to save negotiation.");
    }
  };

  const updateNegotiationStatus = async (negotiationId, status) => {
    try {
      await axios.patch(`${API}/api/negotiations/${negotiationId}`, { status });
      await fetchWorkflowData();
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to update negotiation.");
    }
  };

  const saveQuotation = async (event) => {
    event.preventDefault();
    try {
      await axios.post(`${API}/api/quotations`, {
        ...quotationForm,
        enquiry_id: Number(quotationForm.enquiry_id),
        quoted_amount: Number(quotationForm.quoted_amount || 0),
        discount_percent: Number(quotationForm.discount_percent || 0),
        tax_percent: Number(quotationForm.tax_percent || 0),
        items: quotationForm.items.filter((item) => item.description.trim()).map((item) => ({ ...item, quantity: Number(item.quantity), unit_price: Number(item.unit_price) })),
      });
      alert("Quotation created successfully.");
      setQuotationForm({ enquiry_id: "", quoted_amount: "", discount_percent: "0", tax_percent: "0", valid_until: "", terms: "", items: [{ description: "", quantity: "1", unit_price: "" }] });
      await Promise.all([fetchWorkflowData(), fetchDashboardData()]);
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to create quotation.");
    }
  };

  const saveExpense = async (event) => {
    event.preventDefault();
    try {
      await axios.post(`${API}/api/expenses`, { ...expenseForm, amount: Number(expenseForm.amount), project_id: expenseForm.project_id ? Number(expenseForm.project_id) : null });
      setExpenseForm({ category: "Operational", description: "", amount: "", expense_date: new Date().toISOString().slice(0,10), project_id: "", notes: "" });
      await Promise.all([fetchWorkflowData(), fetchDashboardData()]);
      alert("Expense recorded successfully.");
    } catch (err) { alert(err.response?.data?.detail || "Unable to save expense."); }
  };

  const printQuotation = (item) => {
    const lines = (item.items || []).map((line) => `<tr><td>${line.description}</td><td>${line.quantity}</td><td>${currency(line.unit_price)}</td><td>${currency(line.line_total)}</td></tr>`).join("");
    const html = `<!doctype html><html><head><title>${item.quotation_number}</title><style>body{font-family:Arial,sans-serif;color:#182033;padding:42px}h1{color:#33245e}table{width:100%;border-collapse:collapse;margin-top:28px}th,td{border:1px solid #ddd;padding:12px;text-align:left}th{background:#f3f0fa}.total{margin:25px 0 0 auto;width:280px;line-height:2}.muted{color:#667085}</style></head><body><h1>KeeRa Business Analytics</h1><h2>QUOTATION</h2><p><b>Quotation No:</b> ${item.quotation_number}<br><b>Date:</b> ${String(item.issue_date || item.created_at || "").slice(0,10)}<br><b>Valid Until:</b> ${String(item.valid_until || "—").slice(0,10)}</p><h3>Prepared for: ${item.client_name || "Client"}</h3><p>${item.client_email_snapshot || ""}</p><p><b>Project / Enquiry:</b> ${item.enquiry_title || "—"}</p><table><thead><tr><th>Description</th><th>Qty</th><th>Unit Price</th><th>Amount</th></tr></thead><tbody>${lines || `<tr><td>${item.service_name || item.enquiry_title || "Professional services"}</td><td>1</td><td>${currency(item.quoted_amount)}</td><td>${currency(item.quoted_amount)}</td></tr>`}</tbody></table><div class="total"><div>Subtotal: ${currency(item.subtotal || item.quoted_amount)}</div><div>Discount: ${percentage(item.discount_percent)}</div><div>Tax: ${percentage(item.tax_percent)}</div><h2>Total: ${currency(item.total_amount || item.quoted_amount)}</h2></div><h3>Terms & Conditions</h3><p>${(item.terms || "As mutually agreed in writing.").replaceAll("\n","<br>")}</p><p class="muted">Thank you for considering KeeRa Business Analytics.</p><script>window.onload=()=>window.print()</script></body></html>`;
    const win = window.open("", "_blank"); if (!win) { alert("Please allow pop-ups to print the quotation."); return; } win.document.write(html); win.document.close();
  };

  const updateQuotationStatus = async (quotationId, status) => {
    try {
      await axios.patch(`${API}/api/quotations/${quotationId}/status`, null, { params: { status } });
      await fetchWorkflowData();
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to update quotation status.");
    }
  };

  const closeDeal = async (enquiryId) => {
    const confirmed = window.confirm("Close this deal and create a new project from it?");
    if (!confirmed) return;
    try {
      const response = await axios.post(`${API}/api/deals/${enquiryId}/close`, {});
      alert(response.data?.message || "Deal closed successfully.");
      await Promise.all([fetchDashboardData(), fetchEnquiries(), fetchWorkflowData()]);
    } catch (err) {
      alert(err.response?.data?.detail || "Unable to close this deal.");
    }
  };


  // ==========================================
  // NEGOTIATION MODULE
  // ==========================================
  const renderNegotiations = () => (
    <>
      <div className="welcome-banner"><div><span className="welcome-tag">COMMERCIAL WORKFLOW</span><h1>Negotiation Management</h1><p>Record initial offers, discounts, counteroffers and negotiation outcomes.</p></div><Target size={42} /></div>
      <Panel title="Record an Offer / Counteroffer" subtitle="Each submission is saved against an enquiry and moves it into the Negotiation stage.">
        <form onSubmit={saveNegotiation} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 14 }}>
          <label className="form-group"><span>Enquiry</span><select required value={negotiationForm.enquiry_id} onChange={(e) => setNegotiationForm({ ...negotiationForm, enquiry_id: e.target.value })}><option value="">Select enquiry</option>{enquiries.map((item) => <option key={item.enquiry_id} value={item.enquiry_id}>#{item.enquiry_id} · {item.enquiry_title} — {item.client_name}</option>)}</select></label>
          <label className="form-group"><span>Initial Offer (₹)</span><input type="number" min="1" required value={negotiationForm.offer_amount} onChange={(e) => setNegotiationForm({ ...negotiationForm, offer_amount: e.target.value })} /></label>
          <label className="form-group"><span>Discount (%)</span><input type="number" min="0" max="100" step="0.01" value={negotiationForm.discount_percent} onChange={(e) => setNegotiationForm({ ...negotiationForm, discount_percent: e.target.value })} /></label>
          <label className="form-group"><span>Counteroffer (₹)</span><input type="number" min="0" value={negotiationForm.counter_amount} onChange={(e) => setNegotiationForm({ ...negotiationForm, counter_amount: e.target.value })} /></label>
          <label className="form-group"><span>Notes</span><input value={negotiationForm.notes} onChange={(e) => setNegotiationForm({ ...negotiationForm, notes: e.target.value })} placeholder="Client response, terms, next steps" /></label>
          <div style={{ display: "flex", alignItems: "end" }}><button className="add-client-button" type="submit">Save Negotiation</button></div>
        </form>
      </Panel>
      <Panel title="Negotiation History" subtitle="Track every commercial discussion and its current outcome.">
        {negotiations.length ? <div className="table-wrapper"><table><thead><tr><th>Enquiry</th><th>Client</th><th>Offer</th><th>Discount</th><th>Counteroffer</th><th>Notes</th><th>Status</th><th>Update</th></tr></thead><tbody>{negotiations.map((item) => <tr key={item.negotiation_id}><td>{item.enquiry_title || `#${item.enquiry_id}`}</td><td>{item.client_name || "—"}</td><td>{currency(item.offer_amount)}</td><td>{percentage(item.discount_percent)}</td><td>{item.counter_amount == null ? "—" : currency(item.counter_amount)}</td><td>{item.notes || "—"}</td><td><span className="status-badge">{item.status}</span></td><td><select value={item.status} onChange={(e) => updateNegotiationStatus(item.negotiation_id, e.target.value)}><option>Open</option><option>Counter Offered</option><option>Accepted</option><option>Rejected</option></select></td></tr>)}</tbody></table></div> : <EmptyState message={workflowLoading ? "Loading negotiations..." : "No negotiation records yet. Create the first offer above."} />}
      </Panel>
    </>
  );

  // ==========================================
  // QUOTATION MODULE
  // ==========================================
  const renderQuotations = () => (
    <>
      <div className="welcome-banner"><div><span className="welcome-tag">PROPOSAL MANAGEMENT</span><h1>Quotations</h1><p>Create priced proposals, set validity and track whether clients accept or reject them.</p></div><BriefcaseBusiness size={42} /></div>
      <Panel title="Create New Quotation" subtitle="Generate a quotation linked to an existing enquiry.">
        <form onSubmit={saveQuotation} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 14 }}>
          <label className="form-group"><span>Enquiry / Prospective Client</span><select required value={quotationForm.enquiry_id} onChange={(e) => setQuotationForm({ ...quotationForm, enquiry_id: e.target.value })}><option value="">Select enquiry</option>{enquiries.map((item) => <option key={item.enquiry_id} value={item.enquiry_id}>#{item.enquiry_id} · {item.enquiry_title} — {item.client_name}</option>)}</select></label>
          <label className="form-group"><span>Valid Until</span><input type="date" value={quotationForm.valid_until} onChange={(e) => setQuotationForm({ ...quotationForm, valid_until: e.target.value })} /></label>
          <div className="quotation-line-items" style={{gridColumn:"1 / -1"}}><h4>Services / Project Line Items</h4>{quotationForm.items.map((item,index)=><div className="quotation-line-row" key={index}><input aria-label="Item description" required placeholder="Service or project description" value={item.description} onChange={e=>setQuotationForm({...quotationForm,items:quotationForm.items.map((x,i)=>i===index?{...x,description:e.target.value}:x)})}/><input aria-label="Quantity" type="number" min="0.01" step="0.01" value={item.quantity} onChange={e=>setQuotationForm({...quotationForm,items:quotationForm.items.map((x,i)=>i===index?{...x,quantity:e.target.value}:x)})}/><input aria-label="Unit price" type="number" min="0" step="0.01" placeholder="Unit price ₹" value={item.unit_price} onChange={e=>setQuotationForm({...quotationForm,items:quotationForm.items.map((x,i)=>i===index?{...x,unit_price:e.target.value}:x)})}/><button type="button" className="secondary-button quotation-remove" onClick={()=>setQuotationForm({...quotationForm,items:quotationForm.items.filter((_,i)=>i!==index)})}>Remove</button></div>)}<div className="quotation-add-row"><button type="button" className="secondary-button quotation-add-button" onClick={()=>setQuotationForm({...quotationForm,items:[...quotationForm.items,{description:"",quantity:"1",unit_price:""}]})}>+ Add Line Item</button></div></div>
          <label className="form-group"><span>Discount (%)</span><input type="number" min="0" max="100" step="0.01" value={quotationForm.discount_percent} onChange={(e) => setQuotationForm({ ...quotationForm, discount_percent: e.target.value })} /></label>
          <label className="form-group"><span>Tax (%)</span><input type="number" min="0" max="100" step="0.01" value={quotationForm.tax_percent} onChange={(e) => setQuotationForm({ ...quotationForm, tax_percent: e.target.value })} /></label>
          <label className="form-group" style={{ gridColumn: "1 / -1" }}><span>Terms & Conditions</span><textarea rows="3" value={quotationForm.terms} onChange={(e) => setQuotationForm({ ...quotationForm, terms: e.target.value })} placeholder="Payment milestones, delivery timeline, exclusions..." /></label>
          <div><button className="add-client-button" type="submit">Create Quotation</button></div>
        </form>
      </Panel>
      <Panel title="Quotation Register" subtitle="Manage proposal status and monitor the quoted value.">
        {quotations.length ? <div className="table-wrapper"><table><thead><tr><th>Quote No.</th><th>Enquiry</th><th>Client</th><th>Service</th><th>Amount</th><th>Discount</th><th>Valid Until</th><th>Status</th><th>Update</th><th>PDF</th></tr></thead><tbody>{quotations.map((item) => <tr key={item.quotation_id}><td>{item.quotation_number || `Q-${item.quotation_id}`}</td><td>{item.enquiry_title || `#${item.enquiry_id}`}</td><td>{item.client_name || "—"}</td><td>{item.service_name || "—"}</td><td>{currency(item.quoted_amount)}</td><td>{percentage(item.discount_percent)}</td><td>{item.valid_until ? String(item.valid_until).slice(0,10) : "—"}</td><td><span className="status-badge">{item.status}</span></td><td><select value={item.status} onChange={(e) => updateQuotationStatus(item.quotation_id, e.target.value)}><option>Draft</option><option>Sent</option><option>Accepted</option><option>Rejected</option><option>Expired</option></select></td><td><button className="secondary-button" onClick={() => printQuotation(item)}>Print / Save PDF</button></td></tr>)}</tbody></table></div> : <EmptyState message={workflowLoading ? "Loading quotations..." : "No quotations created yet."} />}
      </Panel>
    </>
  );

  // ==========================================
  // DEAL CLOSING MODULE
  // ==========================================
  const renderDealClosing = () => {
    const closeable = pipeline.filter((item) => !["Won", "Lost"].includes(item.pipeline_stage));
    const closed = pipeline.filter((item) => item.pipeline_stage === "Won");
    return <>
      <div className="welcome-banner"><div><span className="welcome-tag">REVENUE CONVERSION</span><h1>Deal Closing</h1><p>Convert successful sales opportunities into live projects without re-entering client details.</p></div><CheckCircle2 size={42} /></div>
      <div className="metrics-grid"><MetricCard title="Ready to Close" value={numberFormat(closeable.length)} subtitle="Open opportunities" icon={Target} /><MetricCard title="Deals Won" value={numberFormat(closed.length)} subtitle="Successfully converted deals" icon={CheckCircle2} /></div>
      <Panel title="Open Opportunities" subtitle="Closing a deal creates a project and marks the enquiry as Won.">
        {closeable.length ? <div className="table-wrapper"><table><thead><tr><th>Enquiry</th><th>Client</th><th>Service</th><th>Pipeline Stage</th><th>Value</th><th>Action</th></tr></thead><tbody>{closeable.map((item) => <tr key={item.enquiry_id}><td>{item.enquiry_title}</td><td>{item.client_name || "—"}</td><td>{item.service_name || "—"}</td><td>{item.pipeline_stage || "New Lead"}</td><td>{currency(item.quoted_amount || item.expected_budget)}</td><td><button className="add-client-button" onClick={() => closeDeal(item.enquiry_id)}>Close Deal & Create Project</button></td></tr>)}</tbody></table></div> : <EmptyState message="There are no open deals ready for closure." />}
      </Panel>
      <Panel title="Won Deals" subtitle="Deals already converted to projects.">
        {closed.length ? <div className="table-wrapper"><table><thead><tr><th>Enquiry</th><th>Client</th><th>Service</th><th>Value</th><th>Status</th></tr></thead><tbody>{closed.map((item) => <tr key={item.enquiry_id}><td>{item.enquiry_title}</td><td>{item.client_name || "—"}</td><td>{item.service_name || "—"}</td><td>{currency(item.quoted_amount || item.expected_budget)}</td><td><span className="status-badge success">Won</span></td></tr>)}</tbody></table></div> : <EmptyState message="No deals have been closed yet." />}
      </Panel>
    </>;
  };


  // ==========================================
  // BUSINESS FORECASTING MODULE
  // ==========================================
  const renderForecast = () => {
    const history = forecastData.history || [];
    return <>
      <div className="welcome-banner"><div><span className="welcome-tag">PREDICTIVE INTELLIGENCE</span><h1>Business Forecasting</h1><p>Estimate near-term revenue using recent invoicing history and probability-weighted open deals.</p></div><TrendingUp size={42} /></div>
      <div className="metrics-grid"><MetricCard title="Open Deals" value={numberFormat(forecastData.open_deals)} subtitle="Opportunities included in forecast" icon={Target} /><MetricCard title="Weighted Pipeline" value={currency(forecastData.weighted_pipeline_value)} subtitle="Deal value adjusted by stage probability" icon={Wallet} /><MetricCard title="Historical Monthly Average" value={currency(forecastData.historical_monthly_average)} subtitle="Average of latest available months" icon={Activity} /><MetricCard title="Next 3 Months Forecast" value={currency(forecastData.forecast_total_next_3_months)} subtitle="Baseline plus weighted pipeline" icon={TrendingUp} /></div>
      <Panel title="Revenue History & Forecast" subtitle="Actual revenue is based on invoices; forecast is an indicative planning estimate.">
        {history.length ? <div className="chart-container"><ResponsiveContainer width="100%" height={320}><BarChart data={history}><CartesianGrid strokeDasharray="3 3" stroke="#ffffff12" /><XAxis dataKey="month" stroke="#999" tick={{ fontSize: 11 }} tickFormatter={(value) => String(value).slice(0,7)} /><YAxis stroke="#999" tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => currency(value)} contentStyle={{ background: "#211b35", border: "1px solid #51436f", borderRadius: "10px", color: "#fff" }} /><Bar dataKey="actual_revenue" name="Actual Revenue" fill="#9b7bff" radius={[5,5,0,0]} /><Bar dataKey="forecast_revenue" name="Forecast Revenue" fill="#43d9ad" radius={[5,5,0,0]} /></BarChart></ResponsiveContainer></div> : <EmptyState message="No invoice history or forecast data is available yet." />}
      </Panel>
    </>;
  };

  // ==========================================
  // MANAGEMENT REPORTS MODULE
  // ==========================================
  const renderReports = () => {
    const reportSummary = managementReport?.summary || {};
    return <>
      <div className="welcome-banner"><div><span className="welcome-tag">MANAGEMENT INTELLIGENCE</span><h1>Management Reports</h1><p>Consolidated business performance and project profitability snapshot.</p></div><Activity size={42} /></div>
      <div className="panel" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}><div><h3>Management Snapshot</h3><p>Generated {managementReport?.generated_at ? new Date(managementReport.generated_at).toLocaleString() : "when data is available"}</p></div><div style={{display:"flex",gap:10,alignItems:"end",flexWrap:"wrap"}}><label className="form-group"><span>Month</span><select value={reportMonth} onChange={e=>setReportMonth(e.target.value)}>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{new Date(2000,i,1).toLocaleString("en",{month:"long"})}</option>)}</select></label><label className="form-group"><span>Year</span><input type="number" min="2000" max="2100" value={reportYear} onChange={e=>setReportYear(e.target.value)}/></label><button className="add-client-button" onClick={() => { window.open(`${API}/api/management-report/export?month=${reportMonth}&year=${reportYear}`, "_blank"); }}>Download Monthly Project Revenue CSV</button></div></div>
      <div className="metrics-grid"><MetricCard title="Revenue" value={currency(reportSummary.total_revenue)} subtitle="Recorded project revenue" icon={TrendingUp} /><MetricCard title="Total Cost" value={currency(reportSummary.total_cost)} subtitle="Labour and other project costs" icon={Wallet} /><MetricCard title="Net Profit" value={currency(reportSummary.total_profit)} subtitle="Revenue less total cost" icon={Activity} /><MetricCard title="Profit Margin" value={percentage(reportSummary.profit_margin)} subtitle="Overall project margin" icon={Target} /><MetricCard title="Clients" value={numberFormat(reportSummary.total_clients)} subtitle="Registered clients" icon={Users} /><MetricCard title="Open Deals" value={numberFormat(reportSummary.open_deals)} subtitle="Active pipeline opportunities" icon={BriefcaseBusiness} /><MetricCard title="Quotations" value={numberFormat(reportSummary.total_quotations)} subtitle="Created quotations" icon={BriefcaseBusiness} /><MetricCard title="Low-Margin Projects" value={numberFormat(reportSummary.low_margin_projects)} subtitle="Below 20% margin threshold" icon={AlertTriangle} /></div>
      <Panel title="Low-Margin Project Review" subtitle="Projects below the default 20% margin threshold.">
        {managementReport?.low_margin_projects?.length ? <div className="table-wrapper"><table><thead><tr><th>Project</th><th>Client</th><th>Revenue</th><th>Cost</th><th>Profit</th><th>Margin</th></tr></thead><tbody>{managementReport.low_margin_projects.map((item) => <tr key={item.project_id}><td>{item.project_name}</td><td>{item.client_name}</td><td>{currency(item.total_revenue)}</td><td>{currency(item.total_cost)}</td><td>{currency(item.profit)}</td><td><span className="status-badge danger">{percentage(item.profit_margin)}</span></td></tr>)}</tbody></table></div> : <EmptyState message="No low-margin projects identified in the current report." />}
      </Panel>
    </>;
  };

  // ==========================================
  // BUSINESS OVERVIEW
  // ==========================================

  const renderOverview = () => (
    <>
      <div className="welcome-banner">
        <div>
          <span className="welcome-tag">BUSINESS INTELLIGENCE</span>

          <h1>Business Overview</h1>

          <p>
            Monitor profitability, understand performance and make
            data-driven business decisions.
          </p>
        </div>

        <div className="welcome-decoration">
          <Activity size={42} />
        </div>
      </div>

      <div className="metrics-grid">
        <MetricCard
          title="Total Revenue"
          value={currency(overview.total_revenue)}
          subtitle="Revenue across all projects"
          icon={TrendingUp}
          type="revenue"
        />

        <MetricCard
          title="Total Costs"
          value={currency(overview.total_cost)}
          subtitle="Combined project expenditure"
          icon={Wallet}
          type="expense"
        />

        <MetricCard
          title="Net Profit"
          value={currency(overview.total_profit)}
          subtitle="Revenue minus total costs"
          icon={Activity}
          type="profit"
        />

        <MetricCard
          title="Profit Margin"
          value={percentage(overview.profit_margin)}
          subtitle="Overall business margin"
          icon={Target}
          type="margin"
        />
      </div>

      <div className="charts-grid">
        <Panel
          title="Revenue & Profit Trends"
          subtitle="Business financial performance"
        >
          {trends.length > 0 ? (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={trends}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#9b7bff" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#9b7bff" stopOpacity={0} />
                    </linearGradient>

                    <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#43d9ad" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#43d9ad" stopOpacity={0} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff12" />

                  <XAxis dataKey="sale_date" stroke="#999" tick={{ fontSize: 11 }} />

                  <YAxis
                    stroke="#999"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(value) => `${value / 1000}k`}
                  />

                  <Tooltip
                    formatter={(value) => currency(value)}
                    contentStyle={{
                      background: "#211b35",
                      border: "1px solid #51436f",
                      borderRadius: "10px",
                      color: "#fff",
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="total_revenue"
                    name="Revenue"
                    stroke="#9b7bff"
                    fill="url(#revenueGradient)"
                    strokeWidth={3}
                  />

                  <Area
                    type="monotone"
                    dataKey="total_profit"
                    name="Profit"
                    stroke="#43d9ad"
                    fill="url(#profitGradient)"
                    strokeWidth={3}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState message="No trend records available yet." />
          )}
        </Panel>

        <Panel
          title="Service Performance"
          subtitle="Profitability across business services"
        >
          {services.length > 0 ? (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={services} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff12" />

                  <XAxis type="number" stroke="#999" tick={{ fontSize: 10 }} />

                  <YAxis
                    type="category"
                    dataKey="service_name"
                    stroke="#999"
                    tick={{ fontSize: 11 }}
                    width={75}
                  />

                  <Tooltip
                    formatter={(value) => currency(value)}
                    contentStyle={{
                      background: "#211b35",
                      border: "1px solid #51436f",
                      borderRadius: "10px",
                      color: "#fff",
                    }}
                  />

                  <Bar
                    dataKey="total_profit"
                    name="Profit"
                    fill="#9b7bff"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState />
          )}
        </Panel>
      </div>

      <div className="charts-grid">
        <Panel
          title="Project Profitability"
          subtitle="Revenue and profit by project"
        >
          {projects.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Client</th>
                    <th>Revenue</th>
                    <th>Profit</th>
                    <th>Margin</th>
                  </tr>
                </thead>

                <tbody>
                  {projects.map((project) => (
                    <tr key={project.project_id}>
                      <td>{project.project_name}</td>
                      <td>{project.client_name}</td>
                      <td>{currency(project.total_revenue)}</td>
                      <td>{currency(project.profit)}</td>
                      <td>
                        <span
                          className={
                            Number(project.profit_margin) < 20
                              ? "status-badge danger"
                              : "status-badge success"
                          }
                        >
                          {percentage(project.profit_margin)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState />
          )}
        </Panel>

        <Panel
          title="Smart Business Insights"
          subtitle="Automated profitability observations"
        >
          <div className="insights-list">
            {insights.length > 0 ? (
              insights.slice(0, 5).map((item, index) => (
                <div className="insight-item" key={index}>
                  <div className="insight-icon">
                    {item.severity === "High" ? (
                      <AlertTriangle size={18} />
                    ) : (
                      <CheckCircle2 size={18} />
                    )}
                  </div>

                  <div>
                    <h4>{item.project_name}</h4>
                    <p>{item.message}</p>

                    <span>
                      {item.client_name} · {percentage(item.profit_margin)} margin
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState message="No insights available yet." />
            )}
          </div>
        </Panel>
      </div>
    </>
  );

  // ==========================================
  // PROJECT PROFITABILITY
  // ==========================================

  const renderProjects = () => (
    <>
      <div className="welcome-banner">
        <div>
          <span className="welcome-tag">PROJECT INTELLIGENCE</span>

          <h1>Project Profitability</h1>

          <p>
            Understand how much each project earns, spends and contributes
            to business profit.
          </p>
        </div>

        <BriefcaseBusiness size={42} />
      </div>

      <div className="metrics-grid">
        <MetricCard
          title="Total Projects"
          value={numberFormat(projects.length)}
          subtitle="Projects being monitored"
          icon={BriefcaseBusiness}
        />

        <MetricCard
          title="Total Revenue"
          value={currency(overview.total_revenue)}
          subtitle="Revenue from projects"
          icon={TrendingUp}
        />

        <MetricCard
          title="Total Project Cost"
          value={currency(overview.total_cost)}
          subtitle="Combined project costs"
          icon={Wallet}
        />

        <MetricCard
          title="Total Profit"
          value={currency(overview.total_profit)}
          subtitle="Combined project profit"
          icon={Activity}
        />
      </div>

      <Panel
        title="Project Financial Breakdown"
        subtitle="Detailed profitability of every project"
      >
        {projects.length > 0 ? (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Project Name</th>
                  <th>Client</th>
                  <th>Service</th>
                  <th>Revenue</th>
                  <th>Total Cost</th>
                  <th>Profit</th>
                  <th>Margin</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {projects.map((project) => (
                  <tr key={project.project_id}>
                    <td>{project.project_name}</td>
                    <td>{project.client_name}</td>
                    <td>{project.service_name}</td>
                    <td>{currency(project.total_revenue)}</td>
                    <td>{currency(project.total_cost)}</td>
                    <td>{currency(project.profit)}</td>
                    <td>{percentage(project.profit_margin)}</td>

                    <td>
                      <span
                        className={
                          Number(project.profit_margin) < 20
                            ? "status-badge danger"
                            : "status-badge success"
                        }
                      >
                        {Number(project.profit_margin) < 20
                          ? "Low Margin"
                          : "Healthy"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState />
        )}
      </Panel>
    </>
  );

  // ==========================================
  // CLIENT INTELLIGENCE
  // ==========================================

  const renderClients = () => {
    const filteredClients = clients.filter((client) => {
      const searchValue = clientSearch.toLowerCase().trim();

      if (!searchValue) return true;

      return [
        client.client_name,
        client.company_name,
        client.email,
        client.phone,
        client.industry,
        client.region,
      ].some((value) =>
        String(value || "").toLowerCase().includes(searchValue)
      );
    });

    return (
      <>
        {showClientForm ? (
          <div className="client-form-card">
            <div className="client-form-heading">
              <span className="welcome-tag">CLIENT INTELLIGENCE</span>

              <h1>{editingClient ? "Edit Client" : "Register New Client"}</h1>

              <p className="client-form-subtitle">
                Enter the client details below to manage your business relationship.
              </p>
            </div>

            <form onSubmit={handleSaveClient}>
              <div className="client-form-grid">
                <div className="form-group">
                  <label>Client Name *</label>
                  <input
                    type="text"
                    name="client_name"
                    value={clientForm.client_name}
                    onChange={handleClientInput}
                    placeholder="Enter client name"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Company Name</label>
                  <input
                    type="text"
                    name="company_name"
                    value={clientForm.company_name}
                    onChange={handleClientInput}
                    placeholder="Enter company name"
                  />
                </div>

                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    name="email"
                    value={clientForm.email}
                    onChange={handleClientInput}
                    placeholder="Enter email address"
                  />
                </div>

                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="text"
                    name="phone"
                    value={clientForm.phone}
                    onChange={handleClientInput}
                    placeholder="Enter phone number"
                  />
                </div>

                <div className="form-group">
                  <label>Industry</label>
                  <input
                    type="text"
                    name="industry"
                    value={clientForm.industry}
                    onChange={handleClientInput}
                    placeholder="e.g. Healthcare, IT"
                  />
                </div>

                <div className="form-group">
                  <label>Region</label>
                  <input
                    type="text"
                    name="region"
                    value={clientForm.region}
                    onChange={handleClientInput}
                    placeholder="Enter region"
                  />
                </div>
              </div>

              <div className="client-form-actions">
                <button
                  type="button"
                  onClick={() => {
                    setShowClientForm(false);
                    resetClientForm();
                  }}
                >
                  Cancel
                </button>

                <button type="submit">
                  {editingClient ? "Update Client" : "Save Client"}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <>
            <div className="welcome-banner client-welcome-banner">
              <div>
                <span className="welcome-tag">CLIENT INTELLIGENCE</span>

                <h1>Client Management</h1>

                <p>
                  Manage client relationships, register new clients and
                  monitor financial performance.
                </p>
              </div>

              <button
                className="add-client-button"
                onClick={() => {
                  resetClientForm();
                  setShowClientForm(true);
                }}
              >
                + Add New Client
              </button>
            </div>

            <div className="metrics-grid">
              <MetricCard
                title="Total Clients"
                value={numberFormat(clients.length)}
                subtitle="Clients in the platform"
                icon={Users}
              />

              <MetricCard
                title="Total Projects"
                value={numberFormat(
                  clients.reduce(
                    (total, client) =>
                      total + Number(client.total_projects || 0),
                    0
                  )
                )}
                subtitle="Projects across clients"
                icon={BriefcaseBusiness}
              />

              <MetricCard
                title="Client Revenue"
                value={currency(
                  clients.reduce(
                    (total, client) =>
                      total + Number(client.total_revenue || 0),
                    0
                  )
                )}
                subtitle="Combined client revenue"
                icon={TrendingUp}
              />

              <MetricCard
                title="Client Profit"
                value={currency(
                  clients.reduce(
                    (total, client) =>
                      total + Number(client.total_profit || 0),
                    0
                  )
                )}
                subtitle="Combined client profit"
                icon={Activity}
              />
            </div>

            <Panel
              title="Client Performance"
              subtitle="Manage, search and monitor your registered clients"
              action={
                <div className="client-search-box">
                  <Search size={17} />

                  <input
                    type="text"
                    placeholder="Search clients..."
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                  />

                  {clientSearch && (
                    <button
                      type="button"
                      className="clear-search-button"
                      onClick={() => setClientSearch("")}
                      title="Clear search"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              }
            >
              {filteredClients.length > 0 ? (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Client</th>
                        <th>Company</th>
                        <th>Region</th>
                        <th>Projects</th>
                        <th>Revenue</th>
                        <th>Cost</th>
                        <th>Profit</th>
                        <th>Margin</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredClients.map((client) => (
                        <tr key={client.client_id}>
                          <td>
                            <div className="client-table-name">
                              <strong>{client.client_name}</strong>
                              <small>{client.email || "No email provided"}</small>
                            </div>
                          </td>

                          <td>{client.company_name || "—"}</td>
                          <td>{client.region || "—"}</td>
                          <td>{numberFormat(client.total_projects)}</td>
                          <td>{currency(client.total_revenue)}</td>
                          <td>{currency(client.total_cost)}</td>
                          <td>{currency(client.total_profit)}</td>

                          <td>
                            <span
                              className={
                                Number(client.profit_margin) < 20
                                  ? "status-badge danger"
                                  : "status-badge success"
                              }
                            >
                              {percentage(client.profit_margin)}
                            </span>
                          </td>

                          <td>
                            <div className="client-action-buttons">
                              <button
                                type="button"
                                className="client-edit-button"
                                onClick={() => handleEditClient(client)}
                                title="Edit client"
                              >
                                <Pencil size={15} />
                              </button>

                              <button
                                type="button"
                                className="client-delete-button"
                                onClick={() =>
                                  handleDeleteClient(client.client_id)
                                }
                                title="Delete client"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  message={
                    clientSearch
                      ? "No clients match your search."
                      : "No clients have been registered yet."
                  }
                />
              )}
            </Panel>
          </>
        )}
      </>
    );
  };

// ==========================================
// ENQUIRY MANAGEMENT
// ==========================================

// ==========================================
// ENQUIRY MANAGEMENT
// ==========================================

const renderEnquiries = () => {

  const approvedEnquiries = enquiries.filter(
    (item) =>
      item.enquiry_approval !== "Pending" &&
      item.enquiry_approval !== "Declined"
  );

  const filteredEnquiries = approvedEnquiries.filter((enquiry) => {

    const searchValue = enquirySearch.toLowerCase().trim();

    const matchesSearch = [
      enquiry.enquiry_title,
      enquiry.client_name,
      enquiry.company_name,
      enquiry.service_name,
      enquiry.status,
      enquiry.source,
      enquiry.email
    ].some((value) =>
      String(value || "").toLowerCase().includes(searchValue)
    );

    const matchesStatus =
      enquiryStatusFilter === "All" ||
      String(enquiry.status || "").toLowerCase() ===
      enquiryStatusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  const totalBudget = approvedEnquiries.reduce(
    (total, item) => total + Number(item.expected_budget || 0),
    0
  );

  const newEnquiries = approvedEnquiries.filter(
    (item) => item.status === "New"
  ).length;

  const receivedCount = receivedEnquiries.length;

  return (
    <>
      {/* HEADER */}

      <div className="welcome-banner client-welcome-banner">
        <div>
          <span className="welcome-tag">SALES MANAGEMENT</span>
          <h1>Enquiry Management</h1>
          <p>
            Receive customer enquiries, review opportunities and manage
            your business pipeline.
          </p>
        </div>
      </div>
{/* RECEIVED ENQUIRIES + ADD NEW CLIENT */}

<div
  style={{
    display: "flex",
    alignItems: "center",
    gap: "15px",
    marginBottom: "20px",
    flexWrap: "wrap"
  }}
>

  {/* RECEIVED ENQUIRIES */}

  <div
    className="client-form-card"
    onClick={() => {
      setShowReceivedEnquiries((prev) => !prev);
      fetchReceivedEnquiries();
    }}
    style={{
      padding: "12px 18px",
      margin: 0,
      cursor: "pointer",
      display: "flex",
      alignItems: "center",
      gap: "12px",
      width: "fit-content",
      border: receivedCount > 0
        ? "1px solid rgba(255,184,107,0.35)"
        : "1px solid rgba(255,255,255,0.08)"
    }}
  >
    <div
      style={{
        width: "38px",
        height: "38px",
        borderRadius: "11px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(255,184,107,0.12)"
      }}
    >
      <Bell size={20} />
    </div>

    <div>
      <h3 style={{ margin: 0, fontSize: "14px" }}>
        Received Enquiries
      </h3>

      <p style={{ margin: "4px 0 0", opacity: 0.65, fontSize: "12px" }}>
        {receivedCount > 0
          ? `${receivedCount} awaiting approval`
          : "No pending enquiries"}
      </p>
    </div>

    <span className="status-badge danger">
      {receivedCount}
    </span>

    <span style={{ fontSize: "16px" }}>
      {showReceivedEnquiries ? "⌃" : "⌄"}
    </span>
  </div>


  {/* ADD NEW CLIENT ENQUIRY */}

  <div
    className="client-form-card"
    style={{
      padding: "12px 18px",
      margin: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "15px",
      flex: "1",
      flexWrap: "wrap"
    }}
  >
    <div>
      <h3 style={{ margin: 0, fontSize: "14px" }}>
        + Add New Client Enquiry
      </h3>

      <p style={{ margin: "4px 0 0", opacity: 0.65, fontSize: "12px" }}>
        Register enquiries received through phone, email or referral.
      </p>
    </div>

    <button
      className="add-client-button"
      onClick={() => {
        resetEnquiryForm();
        setShowEnquiryForm(true);
      }}
    >
      + Add New Client
    </button>
  </div>

</div>

      {/* EXPANDED RECEIVED ENQUIRIES */}

      {showReceivedEnquiries && (
        <Panel
          title="Pending Client Submissions"
          subtitle="Review submissions and approve or decline them"
        >
          {receivedEnquiries.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              {receivedEnquiries.map((enquiry) => (
                <div
                  key={enquiry.enquiry_id}
                  className="received-enquiry-card"
                >
                  <div className="received-enquiry-top">
                    <div>
                      <span className="welcome-tag">NEW SUBMISSION</span>
                      <h3>{enquiry.enquiry_title}</h3>
                      <p>
                        Received:{" "}
                        {enquiry.submitted_at
                          ? new Date(enquiry.submitted_at).toLocaleString()
                          : "Date unavailable"}
                      </p>
                    </div>

                    <span className="status-badge danger">
                      Pending Approval
                    </span>
                  </div>

                  <div className="received-enquiry-details">
                    <div><span>Client</span><strong>{enquiry.client_name || "—"}</strong></div>
                    <div><span>Company</span><strong>{enquiry.company_name || "—"}</strong></div>
                    <div><span>Email</span><strong>{enquiry.email || "—"}</strong></div>
                    <div><span>Phone</span><strong>{enquiry.phone || "—"}</strong></div>
                    <div><span>Service</span><strong>{enquiry.service_name || "—"}</strong></div>
                    <div><span>Expected Budget</span><strong>{currency(enquiry.expected_budget)}</strong></div>
                    <div><span>Industry</span><strong>{enquiry.industry || "—"}</strong></div>
                    <div><span>Region</span><strong>{enquiry.region || "—"}</strong></div>
                  </div>

                  <div className="received-enquiry-description">
                    <span>Requirements</span>
                    <p>{enquiry.description || "No requirements provided."}</p>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: "12px",
                      justifyContent: "flex-end",
                      marginTop: "20px",
                      flexWrap: "wrap"
                    }}
                  >
                    <button
                      className="client-delete-button"
                      disabled={enquiryActionLoading === enquiry.enquiry_id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeclineEnquiry(enquiry.enquiry_id);
                      }}
                    >
                      {enquiryActionLoading === enquiry.enquiry_id
                        ? "Processing..."
                        : "Decline"}
                    </button>

                    <button
                      className="add-client-button"
                      disabled={enquiryActionLoading === enquiry.enquiry_id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleApproveEnquiry(enquiry.enquiry_id);
                      }}
                    >
                      {enquiryActionLoading === enquiry.enquiry_id
                        ? "Processing..."
                        : "✓ Approve Enquiry"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState message="No pending submissions." />
          )}
        </Panel>
      )}

      {/* METRICS */}

      <div className="metrics-grid">
        <MetricCard
          title="Total Enquiries"
          value={numberFormat(approvedEnquiries.length)}
          subtitle="Approved and registered enquiries"
          icon={Search}
        />

        <MetricCard
          title="Received Enquiries"
          value={numberFormat(receivedCount)}
          subtitle="Awaiting approval"
          icon={Bell}
        />

        <MetricCard
          title="New Enquiries"
          value={numberFormat(newEnquiries)}
          subtitle="New opportunities"
          icon={AlertTriangle}
        />

        <MetricCard
          title="Expected Value"
          value={currency(totalBudget)}
          subtitle="Combined expected budgets"
          icon={TrendingUp}
        />
      </div>



      {/* ADD / EDIT FORM */}

      {showEnquiryForm && (
        <div className="client-form-card" style={{ marginBottom: "25px" }}>
          <div className="client-form-heading">
            <span className="welcome-tag">ENQUIRY REGISTRATION</span>
            <h1>{editingEnquiry ? "Edit Enquiry" : "Add New Client / Enquiry"}</h1>
            <p className="client-form-subtitle">
              Enter the opportunity details below.
            </p>
          </div>

          <form onSubmit={handleSaveEnquiry}>
            <div className="client-form-grid">

              <div className="form-group">
                <label>Enquiry Title *</label>
                <input
                  type="text"
                  name="enquiry_title"
                  value={enquiryForm.enquiry_title}
                  onChange={handleEnquiryInput}
                  required
                />
              </div>

              <div className="form-group">
                <label>Client</label>
                <select
                  name="client_id"
                  value={enquiryForm.client_id}
                  onChange={handleEnquiryInput}
                >
                  <option value="">Select Client</option>
                  {clients.map((client) => (
                    <option key={client.client_id} value={client.client_id}>
                      {client.client_name}
                      {client.company_name ? ` - ${client.company_name}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Required Service</label>
                <select
                  name="service_id"
                  value={enquiryForm.service_id}
                  onChange={handleEnquiryInput}
                >
                  <option value="">Select Service</option>
                  {services.map((service) => (
                    <option key={service.service_id} value={service.service_id}>
                      {service.service_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Expected Budget (₹)</label>
                <input
                  type="number"
                  name="expected_budget"
                  value={enquiryForm.expected_budget}
                  onChange={handleEnquiryInput}
                  min="0"
                />
              </div>

              <div className="form-group">
                <label>Enquiry Date</label>
                <input
                  type="date"
                  name="enquiry_date"
                  value={enquiryForm.enquiry_date}
                  onChange={handleEnquiryInput}
                />
              </div>

              <div className="form-group">
                <label>Status</label>
                <select
                  name="status"
                  value={enquiryForm.status}
                  onChange={handleEnquiryInput}
                >
                  <option value="New">New</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Converted">Converted</option>
                  <option value="Lost">Lost</option>
                </select>
              </div>

              <div className="form-group">
                <label>Source</label>
                <select
                  name="source"
                  value={enquiryForm.source}
                  onChange={handleEnquiryInput}
                >
                  <option value="">Select Source</option>
                  <option value="Website">Website</option>
                  <option value="Referral">Referral</option>
                  <option value="Social Media">Social Media</option>
                  <option value="Email">Email</option>
                  <option value="Phone">Phone</option>
                  <option value="Direct Contact">Direct Contact</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="form-group enquiry-description">
              <label>Description</label>
              <textarea
                name="description"
                value={enquiryForm.description}
                onChange={handleEnquiryInput}
                rows={4}
                placeholder="Describe client requirements..."
              />
            </div>

            <div className="client-form-actions">
              <button
                type="button"
                onClick={() => {
                  setShowEnquiryForm(false);
                  resetEnquiryForm();
                }}
              >
                Cancel
              </button>

              <button type="submit">
                {editingEnquiry ? "Update Enquiry" : "Save Enquiry"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANAGE ENQUIRIES */}

      <Panel
        title="Manage Enquiries"
        subtitle="Approved website submissions and manually registered enquiries"
        action={
          <div className="client-search-box">
            <Search size={17} />

            <input
              type="text"
              placeholder="Search enquiries..."
              value={enquirySearch}
              onChange={(e) => setEnquirySearch(e.target.value)}
            />

            {enquirySearch && (
              <button
                type="button"
                className="clear-search-button"
                onClick={() => setEnquirySearch("")}
              >
                <X size={15} />
              </button>
            )}
          </div>
        }
      >
        <div className="enquiry-filter-bar">
          <label>Filter by status:</label>

          <select
            value={enquiryStatusFilter}
            onChange={(e) => setEnquiryStatusFilter(e.target.value)}
          >
            <option value="All">All Enquiries</option>
            <option value="New">New</option>
            <option value="In Progress">In Progress</option>
            <option value="Converted">Converted</option>
            <option value="Lost">Lost</option>
          </select>

          <span className="enquiry-result-count">
            Showing {filteredEnquiries.length} of {approvedEnquiries.length}
          </span>
        </div>

        {filteredEnquiries.length > 0 ? (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Enquiry</th>
                  <th>Client</th>
                  <th>Service</th>
                  <th>Budget</th>
                  <th>Date</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredEnquiries.map((enquiry) => (
                  <tr key={enquiry.enquiry_id}>
                    <td>
                      <div className="client-table-name">
                        <strong>{enquiry.enquiry_title}</strong>
                        <small>{enquiry.description || "No description"}</small>
                      </div>
                    </td>

                    <td>
                      {enquiry.client_name || "Unassigned"}
                      {enquiry.company_name && (
                        <small className="table-secondary-text">
                          {enquiry.company_name}
                        </small>
                      )}
                    </td>

                    <td>{enquiry.service_name || "—"}</td>
                    <td>{currency(enquiry.expected_budget)}</td>

                    <td>
                      {enquiry.enquiry_date
                        ? String(enquiry.enquiry_date).split("T")[0]
                        : "—"}
                    </td>

                    <td>{enquiry.source || "—"}</td>

                    <td>
                      <span className={`status-badge ${
                        enquiry.status === "Converted"
                          ? "success"
                          : enquiry.status === "Lost"
                          ? "danger"
                          : ""
                      }`}>
                        {enquiry.status || "New"}
                      </span>
                    </td>

                    <td>
                      <div className="client-action-buttons">
                        <button
                          type="button"
                          className="client-edit-button"
                          onClick={() => handleEditEnquiry(enquiry)}
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          className="client-delete-button"
                          onClick={() => handleDeleteEnquiry(enquiry.enquiry_id)}
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            message={
              approvedEnquiries.length === 0
                ? "No approved enquiries yet."
                : "No enquiries match your search or selected status."
            }
          />
        )}
      </Panel>
    </>
  );
};
 // ==========================================
// SALES PIPELINE
// ==========================================

const renderPipeline = () => {
  const stages = [
    { name: "New Lead", probability: 10, color: "#9b7bff" },
    { name: "Contacted", probability: 20, color: "#65a8ff" },
    { name: "Qualified", probability: 40, color: "#43d9ad" },
    { name: "Proposal", probability: 60, color: "#ffb86b" },
    { name: "Negotiation", probability: 80, color: "#ed7aa8" },
    { name: "Won", probability: 100, color: "#43d9ad" },
    { name: "Lost", probability: 0, color: "#ff6b6b" },
  ];

  const getStage = (item) => {
    const status = `${item.status || ""} ${item.quotation_status || ""}`
      .toLowerCase();

    if (
      status.includes("lost") ||
      status.includes("rejected") ||
      status.includes("cancelled")
    ) {
      return "Lost";
    }

    if (
      status.includes("won") ||
      status.includes("accepted") ||
      status.includes("closed")
    ) {
      return "Won";
    }

    if (
      status.includes("negotiat") ||
      status.includes("counter") ||
      status.includes("discussion")
    ) {
      return "Negotiation";
    }

    if (item.quotation_number) {
      return "Proposal";
    }

    if (status.includes("qualified")) {
      return "Qualified";
    }

    if (status.includes("contact")) {
      return "Contacted";
    }

    return "New Lead";
  };

  const getDealValue = (item) =>
    Number(item.quoted_amount || item.expected_budget || 0);

  const openDeals = pipeline.filter(
    (item) => !["Won", "Lost"].includes(getStage(item))
  );

  const totalPipelineValue = openDeals.reduce(
    (total, item) => total + getDealValue(item),
    0
  );

  const weightedPipelineValue = openDeals.reduce(
    (total, item) => {
      const stage = stages.find(
        (stage) => stage.name === getStage(item)
      );

      return (
        total +
        getDealValue(item) * ((stage?.probability || 0) / 100)
      );
    },
    0
  );

  const wonDeals = pipeline.filter(
    (item) => getStage(item) === "Won"
  );

  const lostDeals = pipeline.filter(
    (item) => getStage(item) === "Lost"
  );

  return (
    <>
      {/* HEADER */}

      <div className="welcome-banner">
        <div>
          <span className="welcome-tag">SALES INTELLIGENCE</span>

          <h1>Sales Pipeline</h1>

          <p>
            Monitor opportunities, track deal progress and understand
            your potential revenue.
          </p>
        </div>

        <Target size={42} />
      </div>

      {/* METRICS */}

      <div className="metrics-grid">
        <MetricCard
          title="Total Enquiries"
          value={numberFormat(pipeline.length)}
          subtitle="All recorded opportunities"
          icon={Target}
        />

        <MetricCard
          title="Active Deals"
          value={numberFormat(openDeals.length)}
          subtitle="Deals currently in progress"
          icon={Activity}
        />

        <MetricCard
          title="Pipeline Value"
          value={currency(totalPipelineValue)}
          subtitle="Potential value of active deals"
          icon={TrendingUp}
        />

        <MetricCard
          title="Weighted Revenue"
          value={currency(weightedPipelineValue)}
          subtitle="Revenue adjusted by deal probability"
          icon={Wallet}
        />
      </div>

      {/* DEAL SUMMARY */}

      <div className="metrics-grid">
        <MetricCard
          title="Deals Won"
          value={numberFormat(wonDeals.length)}
          subtitle="Successfully closed deals"
          icon={CheckCircle2}
        />

        <MetricCard
          title="Deals Lost"
          value={numberFormat(lostDeals.length)}
          subtitle="Unsuccessful opportunities"
          icon={Target}
        />
      </div>

      {/* PIPELINE BOARD */}

      <Panel
        title="Sales Pipeline Board"
        subtitle="Opportunities organised by their current sales stage"
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, minmax(230px, 1fr))",
            gap: "16px",
            overflowX: "auto",
            paddingBottom: "15px",
          }}
        >
          {stages.map((stage) => {
            const stageDeals = pipeline.filter(
              (item) => getStage(item) === stage.name
            );

            const stageValue = stageDeals.reduce(
              (total, item) => total + getDealValue(item),
              0
            );

            return (
              <div
                key={stage.name}
                style={{
                  minWidth: "230px",
                  background: "rgba(255,255,255,0.025)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "14px",
                  padding: "14px",
                }}
              >
                {/* STAGE HEADER */}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "14px",
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <span
                        style={{
                          width: "9px",
                          height: "9px",
                          borderRadius: "50%",
                          background: stage.color,
                        }}
                      />

                      <strong>{stage.name}</strong>
                    </div>

                    <small style={{ opacity: 0.6 }}>
                      {stage.probability}% probability
                    </small>
                  </div>

                  <span
                    style={{
                      background: `${stage.color}20`,
                      color: stage.color,
                      padding: "5px 10px",
                      borderRadius: "8px",
                      fontWeight: 600,
                    }}
                  >
                    {stageDeals.length}
                  </span>
                </div>

                {/* STAGE VALUE */}

                <div
                  style={{
                    fontSize: "12px",
                    opacity: 0.7,
                    marginBottom: "14px",
                  }}
                >
                  Stage value: <strong>{currency(stageValue)}</strong>
                </div>

                {/* DEAL CARDS */}

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  {stageDeals.map((item) => (
                    <div
                      key={item.enquiry_id}
                      style={{
                        background: "#211b35",
                        border: "1px solid rgba(255,255,255,0.08)",
                        borderLeft: `3px solid ${stage.color}`,
                        borderRadius: "10px",
                        padding: "13px",
                      }}
                    >
                      {/* ENQUIRY TITLE */}

                      <strong style={{ fontSize: "13px" }}>
                        {item.enquiry_title || "Untitled Enquiry"}
                      </strong>

                      {/* CLIENT */}

                      <p
                        style={{
                          fontSize: "12px",
                          opacity: 0.7,
                          margin: "8px 0",
                        }}
                      >
                        {item.client_name || "Unknown Client"}
                      </p>

                      {/* SERVICE */}

                      <div
                        style={{
                          fontSize: "12px",
                          marginBottom: "10px",
                        }}
                      >
                        Service: {item.service_name || "Not specified"}
                      </div>

                      {/* DEAL VALUE */}

                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: "15px",
                          marginBottom: "8px",
                        }}
                      >
                        {currency(getDealValue(item))}
                      </div>

                      {/* QUOTATION AND PROBABILITY */}

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "11px",
                          opacity: 0.65,
                        }}
                      >
                        <span>
                          {item.quotation_number
                            ? `Quote: ${item.quotation_number}`
                            : "No quotation"}
                        </span>

                        <span>{stage.probability}%</span>
                      </div>
                    </div>
                  ))}

                  {/* EMPTY STAGE */}

                  {stageDeals.length === 0 && (
                    <div
                      style={{
                        textAlign: "center",
                        padding: "25px 10px",
                        opacity: 0.35,
                        fontSize: "12px",
                        border: "1px dashed rgba(255,255,255,0.15)",
                        borderRadius: "10px",
                      }}
                    >
                      No deals in this stage
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>
    </>
  );
};
  // ==========================================
  // SERVICE PERFORMANCE
  // ==========================================

  const renderServices = () => {
    const totalRevenue = services.reduce(
      (total, service) => total + Number(service.total_revenue || service.revenue || 0),
      0
    );
    const totalCost = services.reduce(
      (total, service) => total + Number(service.total_cost || service.cost || 0),
      0
    );
    const totalProfit = services.reduce(
      (total, service) => total + Number(service.total_profit ?? service.profit ?? (Number(service.total_revenue || service.revenue || 0) - Number(service.total_cost || service.cost || 0))),
      0
    );
    const totalProjects = services.reduce(
      (total, service) => total + Number(service.total_projects || service.project_count || 0),
      0
    );
    const overallMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

    return (
      <>
        <div className="welcome-banner">
          <div>
            <span className="welcome-tag">SERVICE INTELLIGENCE</span>
            <h1>Service Performance</h1>
            <p>Compare revenue, costs, profit and profitability across your business services.</p>
          </div>
          <div className="welcome-decoration"><Layers size={42} /></div>
        </div>

        <div className="metrics-grid">
          <MetricCard title="Services" value={numberFormat(services.length)} subtitle="Business service categories" icon={Layers} type="revenue" />
          <MetricCard title="Projects" value={numberFormat(totalProjects)} subtitle="Projects across all services" icon={BriefcaseBusiness} type="profit" />
          <MetricCard title="Total Revenue" value={currency(totalRevenue)} subtitle="Revenue from all services" icon={TrendingUp} type="revenue" />
          <MetricCard title="Total Profit" value={currency(totalProfit)} subtitle={`Overall service margin ${percentage(overallMargin)}`} icon={Activity} type="margin" />
        </div>

        <div className="charts-grid">
          <Panel title="Profit by Service" subtitle="Compare service-level profitability">
            {services.length > 0 ? (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={services} layout="vertical" margin={{ left: 12, right: 18 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff12" />
                    <XAxis type="number" stroke="#999" tick={{ fontSize: 10 }} tickFormatter={(value) => `${value / 1000}k`} />
                    <YAxis type="category" dataKey="service_name" stroke="#999" tick={{ fontSize: 11 }} width={100} />
                    <Tooltip formatter={(value) => currency(value)} contentStyle={{ background: "#211b35", border: "1px solid #51436f", borderRadius: "10px", color: "#fff" }} />
                    <Bar dataKey="total_profit" name="Profit" fill="#9b7bff" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState message="No service performance records available yet." />}
          </Panel>

          <Panel title="Revenue by Service" subtitle="Revenue distribution across services">
            {services.length > 0 ? (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie data={services} dataKey="total_revenue" nameKey="service_name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                      {services.map((service, index) => <Cell key={`${service.service_id ?? service.service_name ?? index}`} fill={["#9b7bff", "#43d9ad", "#ffb86b", "#ff6b9b", "#6bb8ff", "#b8e986"][index % 6]} />)}
                    </Pie>
                    <Tooltip formatter={(value) => currency(value)} contentStyle={{ background: "#211b35", border: "1px solid #51436f", borderRadius: "10px", color: "#fff" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : <EmptyState message="No service revenue records available yet." />}
          </Panel>
        </div>

        <Panel title="Service Profitability Details" subtitle="Revenue, costs, profit and margins for every service">
          {services.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead><tr><th>Service</th><th>Projects</th><th>Revenue</th><th>Cost</th><th>Profit</th><th>Profit Margin</th></tr></thead>
                <tbody>
                  {services.map((service, index) => {
                    const revenue = Number(service.total_revenue || service.revenue || 0);
                    const cost = Number(service.total_cost || service.cost || 0);
                    const profit = Number(service.total_profit ?? service.profit ?? (revenue - cost));
                    const margin = Number(service.profit_margin ?? (revenue > 0 ? (profit / revenue) * 100 : 0));
                    return (
                      <tr key={service.service_id ?? service.service_name ?? index}>
                        <td>{service.service_name || service.name || "Unnamed service"}</td>
                        <td>{numberFormat(service.total_projects || service.project_count || 0)}</td>
                        <td>{currency(revenue)}</td><td>{currency(cost)}</td><td>{currency(profit)}</td>
                        <td><span className={`status-badge ${margin < 20 ? "danger" : "success"}`}>{percentage(margin)}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr><th>Total</th><th>{numberFormat(totalProjects)}</th><th>{currency(totalRevenue)}</th><th>{currency(totalCost)}</th><th>{currency(totalProfit)}</th><th>{percentage(overallMargin)}</th></tr></tfoot>
              </table>
            </div>
          ) : <EmptyState message="Service records will appear here once projects are recorded." />}
        </Panel>
      </>
    );
  };

  // ==========================================
  // COST ANALYSIS
  // ==========================================

  const costTotal = costItems.reduce((sum,item)=>sum+(Number(item.amount)||0),0);
  const costBudgetNumber = Number(costBudget)||0;
  const costProfit = costBudgetNumber-costTotal;
  const costMargin = costBudgetNumber ? costProfit/costBudgetNumber*100 : 0;
  const liveRecommendation = costBudgetNumber<=0 ? null : costMargin>=30 ? "Accept" : costMargin>=20 ? "Accept with Caution" : costMargin>=10 ? "Renegotiate" : "Reject";
  const approveCostAnalysis = async (event) => { event.preventDefault(); if(!costProjectId || costBudgetNumber<=0 || !costItems.some(x=>x.description.trim() && Number(x.amount)>0)){ alert("Select a project, enter its budget and add at least one expense."); return; } try { const response=await axios.post(`${API}/api/project-cost-analyses/approve`,{project_id:Number(costProjectId),project_budget:costBudgetNumber,items:costItems.filter(x=>x.description.trim() && Number(x.amount)>0)}); setCostRecommendation(response.data); setCostItems([{category:"Employee",description:"",amount:""}]); setCostBudget(""); await Promise.all([fetchWorkflowData(),fetchDashboardData()]); alert(`Analysis approved. Recommendation: ${response.data.recommendation}`); } catch(err){ alert(err.response?.data?.detail || "Unable to approve cost analysis."); } };

  const renderCosts = () => (
    <>
      <div className="welcome-banner">
        <div>
          <span className="welcome-tag">COST INTELLIGENCE</span>

          <h1>Cost Analysis</h1>

          <p>
            Understand employee costs, project expenses and infrastructure
            expenditure.
          </p>
        </div>

        <Wallet size={42} />
      </div>

      <Panel title="Add Project Cost Analysis" subtitle="Enter the client's offered budget, add every expected or actual project expense, review KeeRa's recommendation, then approve and save.">
        <form onSubmit={approveCostAnalysis} className="project-cost-analysis-form">
          <div className="cost-analysis-top-fields">
            <label className="form-group"><span>Project</span><select required value={costProjectId} onChange={e=>setCostProjectId(e.target.value)}><option value="">Select existing project</option>{projects.map(p=><option key={p.project_id} value={p.project_id}>{p.project_name}</option>)}</select></label>
            <label className="form-group"><span>Client-approved budget (₹)</span><input required type="number" min="1" step="0.01" value={costBudget} onChange={e=>setCostBudget(e.target.value)} placeholder="Enter offered project budget"/></label>
          </div>
          <h3 className="cost-entry-heading">Project Expense Breakdown</h3>
          {["Employee","Infrastructure","Operational","Software","Marketing","Administrative","Miscellaneous"].map(category=>{const expanded=costOpenCategory===category;const rows=costItems.map((x,i)=>({...x,index:i})).filter(x=>x.category===category);return <section className="cost-category-accordion" key={category}><button type="button" className="cost-category-toggle" onClick={()=>setCostOpenCategory(expanded?"":category)}><span>{category} Costs</span><span>{rows.reduce((v,x)=>v+(Number(x.amount)||0),0).toLocaleString("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0})}　{expanded?"−":"＋"}</span></button>{expanded&&<div className="cost-category-content">{rows.map(row=><div className="cost-entry-row" key={row.index}><label className="form-group"><span>Description / Name</span><input value={row.description} placeholder={category==="Employee"?"Employee name / role":"Expense description"} onChange={e=>setCostItems(old=>old.map((x,i)=>i===row.index?{...x,description:e.target.value}:x))}/></label><label className="form-group"><span>Amount (₹)</span><input type="number" min="0" step="0.01" value={row.amount} placeholder="Enter amount" onChange={e=>setCostItems(old=>old.map((x,i)=>i===row.index?{...x,amount:e.target.value}:x))}/></label><button type="button" className="secondary-button" onClick={()=>setCostItems(old=>old.filter((_,i)=>i!==row.index))}>Remove</button></div>)}<button type="button" className="cost-add-entry" onClick={()=>setCostItems(old=>[...old,{category,description:"",amount:""}])}>+ Add {category} Expense</button></div>}</section>})}
          <div className="cost-analysis-summary"><h3>Budget vs Expense Comparison</h3><div><span>Client budget</span><strong>{currency(costBudgetNumber)}</strong></div><div><span>Total entered expenses</span><strong>{currency(costTotal)}</strong></div><div><span>Remaining budget</span><strong>{currency(costProfit)}</strong></div><div><span>Projected profit margin</span><strong>{percentage(costMargin)}</strong></div>{liveRecommendation&&<div className={`cost-recommendation ${liveRecommendation==="Accept"?"good":liveRecommendation==="Accept with Caution"?"caution":liveRecommendation==="Renegotiate"?"warning":"bad"}`}><b>KEERA RECOMMENDATION: {liveRecommendation.toUpperCase()}</b><p>{liveRecommendation==="Accept"?"Projected margin is 30% or higher.":liveRecommendation==="Accept with Caution"?"Projected margin is 20–29%. Review cost assumptions before proceeding.":liveRecommendation==="Renegotiate"?"Projected margin is 10–19%. Consider negotiating a higher budget or reducing costs.":"Projected margin is below 10% or the project is loss-making. Reject or substantially renegotiate."}</p></div>}<p className="cost-analysis-note">Recommendation thresholds: ≥30% Accept · 20–29% Caution · 10–19% Renegotiate · below 10% Reject.</p></div>
          <button className="add-client-button" type="submit">Approve &amp; Save Cost Analysis</button>
        </form>
      </Panel>
      <Panel title="Approved Cost Analysis Records" subtitle="Approved breakdowns are saved here and their costs are included in project profitability.">
        {costAnalyses.length?<div className="table-wrapper"><table><thead><tr><th>Project</th><th>Budget</th><th>Total Expenses</th><th>Expected Profit</th><th>Margin</th><th>Recommendation</th><th>Date</th></tr></thead><tbody>{costAnalyses.map(row=><tr key={row.analysis_id}><td>{row.project_name}</td><td>{currency(row.project_budget)}</td><td>{currency(row.total_expenses)}</td><td>{currency(row.expected_profit)}</td><td>{percentage(row.profit_margin)}</td><td><span className="status-badge">{row.recommendation}</span></td><td>{String(row.created_at||"").slice(0,10)}</td></tr>)}</tbody></table></div>:<EmptyState message="No approved project cost analyses yet."/>}
      </Panel>
      <div className="metrics-grid">
        <MetricCard
          title="Total Business Cost"
          value={currency(overview.total_cost)}
          subtitle="All recorded project costs"
          icon={Wallet}
        />

        <MetricCard
          title="Employee Cost"
          value={currency(
            costs.reduce(
              (total, item) => total + Number(item.labour_cost || 0),
              0
            )
          )}
          subtitle="Project labour expenditure"
          icon={Users}
        />

        <MetricCard
          title="Other Expenses"
          value={currency(
            costs.reduce(
              (total, item) => total + Number(item.expense_cost || 0),
              0
            )
          )}
          subtitle="Additional project expenses"
          icon={TrendingDown}
        />

        <MetricCard
          title="Infrastructure Cost"
          value={currency(
            costs.reduce(
              (total, item) =>
                total + Number(item.infrastructure_cost || 0),
              0
            )
          )}
          subtitle="Infrastructure expenditure"
          icon={Layers}
        />
      </div>

      <Panel
        title="Project Cost Breakdown"
        subtitle="Compare the different cost components"
      >
        {costs.length > 0 ? (
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={costs}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff12" />

                <XAxis dataKey="project_name" stroke="#999" tick={{ fontSize: 10 }} />

                <YAxis stroke="#999" tick={{ fontSize: 11 }} />

                <Tooltip
                  formatter={(value) => currency(value)}
                  contentStyle={{
                    background: "#211b35",
                    border: "1px solid #51436f",
                    borderRadius: "10px",
                    color: "#fff",
                  }}
                />

                <Bar
                  dataKey="labour_cost"
                  name="Employee Cost"
                  stackId="cost"
                  fill="#9b7bff"
                />

                <Bar
                  dataKey="expense_cost"
                  name="Other Expenses"
                  stackId="cost"
                  fill="#ffb86b"
                />

                <Bar
                  dataKey="infrastructure_cost"
                  name="Infrastructure Cost"
                  stackId="cost"
                  fill="#43d9ad"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState />
        )}
      </Panel>

      <Panel
        title="Detailed Cost Records"
        subtitle="Cost distribution for each project"
      >
        {costs.length > 0 ? (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Employee Cost</th>
                  <th>Other Expenses</th>
                  <th>Infrastructure Cost</th>
                  <th>Total Cost</th>
                </tr>
              </thead>

              <tbody>
                {costs.map((item, index) => (
                  <tr key={index}>
                    <td>{item.project_name}</td>
                    <td>{currency(item.labour_cost)}</td>
                    <td>{currency(item.expense_cost)}</td>
                    <td>{currency(item.infrastructure_cost)}</td>
                    <td>{currency(item.total_cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState />
        )}
      </Panel>
    </>
  );

  // ==========================================
  // SMART INSIGHTS
  // ==========================================

  const renderInsights = () => (
    <>
      <div className="welcome-banner">
        <div>
          <span className="welcome-tag">BUSINESS INTELLIGENCE</span>

          <h1>Smart Insights</h1>

          <p>
            Identify low-margin projects and highlight strong profitability
            performance.
          </p>
        </div>

        <Lightbulb size={42} />
      </div>

      <div className="metrics-grid">
        <MetricCard
          title="Total Insights"
          value={numberFormat(insights.length)}
          subtitle="Automated observations"
          icon={Lightbulb}
        />

        <MetricCard
          title="Low-Margin Projects"
          value={numberFormat(
            insights.filter((item) => item.severity === "High").length
          )}
          subtitle="Projects requiring attention"
          icon={AlertTriangle}
        />

        <MetricCard
          title="Strong Projects"
          value={numberFormat(
            insights.filter((item) => item.severity === "Positive").length
          )}
          subtitle="Projects with strong margins"
          icon={CheckCircle2}
        />

        <MetricCard
          title="Overall Margin"
          value={percentage(overview.profit_margin)}
          subtitle="Current business profit margin"
          icon={Target}
        />
      </div>

      <Panel
        title="Profitability Intelligence"
        subtitle="Automated project-level observations"
      >
        {insights.length > 0 ? (
          <div className="insights-list">
            {insights.map((item, index) => (
              <div className="insight-item" key={index}>
                <div className="insight-icon">
                  {item.severity === "High" ? (
                    <AlertTriangle size={20} />
                  ) : (
                    <CheckCircle2 size={20} />
                  )}
                </div>

                <div>
                  <h4>{item.project_name}</h4>
                  <p>{item.message}</p>

                  <span>
                    {item.client_name} · {item.service_name} ·{" "}
                    {percentage(item.profit_margin)} margin
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState message="No profitability insights available." />
        )}
      </Panel>
    </>
  );

  // ==========================================
  // REGIONAL PERFORMANCE
  // ==========================================

  const renderRegions = () => (
    <Panel
      title="Regional Performance"
      subtitle="Revenue and profitability by business region"
    >
      {regions.length > 0 ? (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Region</th>
                <th>Clients</th>
                <th>Projects</th>
                <th>Revenue</th>
                <th>Cost</th>
                <th>Profit</th>
                <th>Margin</th>
              </tr>
            </thead>

            <tbody>
              {regions.map((region, index) => (
                <tr key={index}>
                  <td>{region.region}</td>
                  <td>{region.total_customers}</td>
                  <td>{region.total_projects}</td>
                  <td>{currency(region.total_revenue)}</td>
                  <td>{currency(region.total_cost)}</td>
                  <td>{currency(region.total_profit)}</td>
                  <td>{percentage(region.profit_margin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState />
      )}
    </Panel>
  );

  // ==========================================
  // ACTIVE VIEW
  // ==========================================

  const renderActiveView = () => {
    switch (activeView) {
      case "Project Profitability":
        return renderProjects();

      case "Client Intelligence":
        return renderClients();

      case "Enquiry Management":
        return renderEnquiries();

      case "Service Performance":
        return renderServices();

      case "Sales Pipeline":
        return renderPipeline();

      case "Cost Analysis":
        return renderCosts();

      case "Smart Insights":
        return renderInsights();

      case "Negotiation":
        return renderNegotiations();

      case "Quotations":
        return renderQuotations();

      case "Deal Closing":
        return renderDealClosing();

      case "Business Forecasting":
        return renderForecast();

      case "Management Reports":
        return renderReports();

      case "Regional Performance":
        return renderRegions();

      default:
        return renderOverview();
    }
  };

  // ==========================================
  // MAIN APPLICATION UI
  // ==========================================

  if (authChecking) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#080d1b", color: "#e8edff", fontFamily: "Outfit, sans-serif" }}>
        <div style={{ textAlign: "center" }}><div className="loading-spinner" /><h3>Checking KeeRa session...</h3></div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "radial-gradient(circle at 20% 10%, #18234a 0, #0b1022 42%, #070b16 100%)", color: "#eef2ff", fontFamily: "Outfit, sans-serif" }}>
        <form onSubmit={handleLogin} style={{ width: "min(420px, 100%)", padding: "38px 34px", border: "1px solid rgba(139, 119, 255, .3)", borderRadius: 22, background: "rgba(15, 22, 45, .94)", boxShadow: "0 24px 80px rgba(0,0,0,.4)" }}>
          <div style={{ width: 54, height: 54, display: "grid", placeItems: "center", borderRadius: 16, background: "linear-gradient(135deg,#7658f5,#20b8d5)", fontSize: 25, fontWeight: 800, marginBottom: 22 }}>K</div>
          <div style={{ color: "#9ba9d0", fontSize: 11, letterSpacing: 2, fontWeight: 700 }}>KEERA BUSINESS ANALYTICS</div>
          <h1 style={{ margin: "10px 0 6px", fontSize: 29 }}>Welcome back</h1>
          <p style={{ color: "#9ba8c7", margin: "0 0 28px" }}>Sign in to access your business workspace.</p>
          <label style={{ display: "block", marginBottom: 8, color: "#cbd5f1", fontSize: 13 }}>Email address</label>
          <input type="email" required autoComplete="username" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Enter your email" style={{ width: "100%", boxSizing: "border-box", padding: "14px 15px", borderRadius: 10, border: "1px solid #303b5d", background: "#0b1329", color: "white", outline: "none", marginBottom: 19 }} />
          <label style={{ display: "block", marginBottom: 8, color: "#cbd5f1", fontSize: 13 }}>Password</label>
          <input type="password" required autoComplete="current-password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="Enter your password" style={{ width: "100%", boxSizing: "border-box", padding: "14px 15px", borderRadius: 10, border: "1px solid #303b5d", background: "#0b1329", color: "white", outline: "none", marginBottom: 18 }} />
          {loginError && <div role="alert" style={{ color: "#ff929e", background: "rgba(255,80,100,.1)", border: "1px solid rgba(255,80,100,.25)", borderRadius: 9, padding: 11, fontSize: 13, marginBottom: 16 }}>{loginError}</div>}
          <button type="submit" disabled={loginLoading} style={{ width: "100%", padding: 14, border: 0, borderRadius: 10, color: "white", fontWeight: 700, fontSize: 15, cursor: loginLoading ? "wait" : "pointer", background: "linear-gradient(100deg,#7658f5,#1aaecb)", opacity: loginLoading ? .7 : 1 }}>{loginLoading ? "Signing in..." : "Sign in"}</button>
        </form>
      </div>
    );
  }

  return (
    <div className="app-container">
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <Activity size={23} />
          </div>

          <div>
            <h2>KeeRa</h2>
            <span>BUSINESS ANALYTICS</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="nav-heading">WORKSPACE</div>

        <nav>
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                className={`nav-item ${
                  activeView === item.label ? "active" : ""
                }`}
                onClick={() => {
                  setActiveView(item.label);
                  setMobileMenu(false);

                  setShowClientForm(false);
                  resetClientForm();

                  setShowEnquiryForm(false);
                  resetEnquiryForm();
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="nav-heading secondary-heading">
          ADDITIONAL
        </div>

        <button
          className={`nav-item ${
            activeView === "Regional Performance" ? "active" : ""
          }`}
          onClick={() => {
            setActiveView("Regional Performance");
            setMobileMenu(false);

            setShowClientForm(false);
            resetClientForm();

            setShowEnquiryForm(false);
            resetEnquiryForm();
          }}
        >
          <TrendingUp size={19} />
          <span>Regional Performance</span>
        </button>

        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <span className="online-dot"></span>
            <span>Business intelligence active</span>
          </div>

          <p>KeeRa Business Analytics</p>
          <small>Profit-driven decisions.</small>
        </div>
      </aside>

      {mobileMenu && (
        <div
          className="sidebar-overlay"
          onClick={() => setMobileMenu(false)}
        />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              onClick={() => setMobileMenu(true)}
            >
              <Menu size={22} />
            </button>

            <div>
              <span className="breadcrumb">KEERA / WORKSPACE</span>
              <h3>{activeView}</h3>
            </div>
          </div>

          <div className="topbar-right">
            <button
              className="refresh-button"
              onClick={() => {
                fetchDashboardData();
                fetchEnquiries();
                fetchWorkflowData();
              }}
              title="Refresh dashboard"
            >
              <RefreshCw size={17} />
            </button>

            <button
              className="notification-button"
              title="Notifications"
            >
              <Bell size={18} />
            </button>

            <div title={authUser.email || authUser.name || "Signed in"} className="profile-avatar">{(authUser.name || authUser.email || "K").charAt(0).toUpperCase()}</div>
            <button className="refresh-button" onClick={handleLogout} title="Sign out" aria-label="Sign out" style={{ marginLeft: 8 }}>Sign out</button>
          </div>
        </header>

        <div className="dashboard-content">
          {loading ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>

              <h3>Loading KeeRa Analytics...</h3>

              <p>Connecting your business intelligence data.</p>
            </div>
          ) : error ? (
            <div className="error-state">
              <AlertTriangle size={30} />

              <h3>Connection Error</h3>

              <p>{error}</p>

              <button
                onClick={() => {
                  fetchDashboardData();
                  fetchEnquiries();
                  fetchWorkflowData();
                }}
              >
                Try Again
              </button>
            </div>
          ) : (
            renderActiveView()
          )}
        </div>

        <footer className="footer">
          <span>KeeRa Business Analytics</span>

          <span>Turning data into profitable decisions.</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
