/**
 * ============================================================================
 * FARM ERP v2.0.0 - FRONTEND APPLICATION CONTROLLER
 * ============================================================================
 * Description: Manages authentication state (without manual URL/Token inputs),
 *              SHA-256 password hashing, API calls to Google Apps Script,
 *              role-based UI rendering, image Base64 conversion, and filters.
 * ============================================================================
 */

// ============================================================================
// 1. CONFIGURATION (SET YOUR APPS SCRIPT WEB APP URL ONCE HERE)
// ============================================================================
const API_CONFIG = {
  WEB_APP_URL: "https://script.google.com/macros/s/AKfycbyuc7UOl_nZbG_JjmNdfO-gU4qAqPpvw4GW06dBFNMm_2ftIWDRB3x1u1HKdQD5mZgy/exec",
  STORAGE_KEY: "farm_erp_session_v2"
};

// Global Application State
let APP_STATE = {
  auth: null,      // { username, passwordHash }
  user: null,      // { userId, username, name, role, allowedProjects, canAddUsers }
  data: null       // { projects, cattle, land, transactions, investors, categories, users, notifications, changelog }
};

// ============================================================================
// 2. INITIALIZATION & SESSION RESTORE
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  setDefaultDates();
  bindEventListeners();

  // Check if user session exists in localStorage
  const savedSession = localStorage.getItem(API_CONFIG.STORAGE_KEY);
  if (savedSession) {
    APP_STATE.auth = JSON.parse(savedSession);
    loadDashboardData();
  }
});

/**
 * Sets today's date as default on date input fields
 */
function setDefaultDates() {
  const today = new Date().toISOString().split("T")[0];
  const currentMonth = today.slice(0, 7);

  ["txn-date", "batch-date", "cow-date", "land-start-date"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = today;
  });

  const monthFilter = document.getElementById("dairy-month-filter");
  if (monthFilter) monthFilter.value = currentMonth;
}

// ============================================================================
// 3. EVENT LISTENERS
// ============================================================================
function bindEventListeners() {
  // Login Submit
  document.getElementById("login-form").addEventListener("submit", handleLoginSubmit);

  // Logout & Refresh
  document.getElementById("logout-btn").addEventListener("click", handleLogout);
  document.getElementById("refresh-btn").addEventListener("click", () => loadDashboardData());

  // Dairy Monthly Filter Change
  document.getElementById("dairy-month-filter").addEventListener("change", renderDairySection);

  // Toggle Lease Fields in Add Land Modal
  document.getElementById("land-ownership").addEventListener("change", (e) => {
    const leaseBox = document.getElementById("lease-fields-box");
    const isLeased = e.target.value === "Leased/Rented";
    leaseBox.classList.toggle("d-none", !isLeased);
    document.getElementById("land-next-payment").required = isLeased;
  });

  // Form Submissions
  document.getElementById("txn-form").addEventListener("submit", submitTransactionForm);
  document.getElementById("batch-form").addEventListener("submit", submitBatchForm);
  document.getElementById("cattle-form").addEventListener("submit", submitCattleForm);
  document.getElementById("land-form").addEventListener("submit", submitLandForm);
  document.getElementById("user-form").addEventListener("submit", submitUserForm);
  document.getElementById("version-form").addEventListener("submit", submitVersionForm);
  document.getElementById("investor-form").addEventListener("submit", submitInvestorForm);

  // Mark All Notifications Read
  document.getElementById("mark-all-read-btn").addEventListener("click", async () => {
    await callApi("markNotificationRead", { markAll: true });
    loadDashboardData();
  });

}

// ============================================================================
// 4. AUTHENTICATION & SHA-256 HASHING
// ============================================================================

/**
 * Generates SHA-256 hex digest from plain text password
 */
async function sha256(text) {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Handles Login Form submission
 */
async function handleLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  const remember = document.getElementById("remember-me").checked;
  const errorBox = document.getElementById("login-error");

  errorBox.classList.add("d-none");
  toggleLoader(true);

  try {
    const passwordHash = await sha256(password);
    APP_STATE.auth = { username, passwordHash };

    const res = await callApi("login", {});
    if (res.status !== "success") {
      throw new Error(res.message || "লগইন ব্যর্থ হয়েছে।");
    }

    if (remember) {
      localStorage.setItem(API_CONFIG.STORAGE_KEY, JSON.stringify(APP_STATE.auth));
    }

    await loadDashboardData();
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.classList.remove("d-none");
  } finally {
    toggleLoader(false);
  }
}

/**
 * Clears session and returns to login screen
 */
function handleLogout() {
  localStorage.removeItem(API_CONFIG.STORAGE_KEY);
  APP_STATE = { auth: null, user: null, data: null };
  document.getElementById("app-view").classList.add("d-none");
  document.getElementById("login-view").classList.remove("d-none");
}

// ============================================================================
// 5. CORE API COMMUNICATION
// ============================================================================

/**
 * Sends POST requests to Google Apps Script Web App
 */
async function callApi(action, data = {}) {
  const response = await fetch(API_CONFIG.WEB_APP_URL, {
    method: "POST",
    body: JSON.stringify({
      action: action,
      auth: APP_STATE.auth,
      data: data
    })
  });
  return await response.json();
}

/**
 * Loads all role-filtered data and renders the dashboard
 */
async function loadDashboardData() {
  toggleLoader(true);
  try {
    const res = await callApi("getDashboardData", {});
    if (res.status !== "success") {
      handleLogout();
      return;
    }

    APP_STATE.user = res.user;
    APP_STATE.data = res.data;

    // Switch View
    document.getElementById("login-view").classList.add("d-none");
    document.getElementById("app-view").classList.remove("d-none");

    // Set Header Info & Version
    document.getElementById("nav-version").textContent = res.version;
    document.getElementById("nav-user-name").textContent = res.user.name;
    document.getElementById("nav-user-role").textContent = `Role: ${res.user.role}`;

    // Show Admin-Only UI Elements
    const isAdmin = res.user.role === "Admin";
    document.querySelectorAll(".admin-only").forEach(el => {
      el.classList.toggle("d-none", !isAdmin);
    });
    document.getElementById("notif-toggle-btn").classList.toggle("d-none", !isAdmin);

    renderAllSections();
  } catch (err) {
    alert("সার্ভার থেকে ডাটা লোড করতে সমস্যা হয়েছে: " + err.message);
  } finally {
    toggleLoader(false);
  }
}

/**
 * Adds a new Investor (Restricted to Admin)
 */
function handleAddInvestor(user, data) {
  if (user.role !== "Admin") {
    return buildJsonResponse({ status: "error", message: "Permission denied. Only Admin can add investors." });
  }

  const sheet = getSheet(CONFIG.SHEETS.INVESTORS);
  const newId = generateNextId(sheet, "INV-", 1);
  const nextRow = sheet.getLastRow() + 1;

  // Dynamic formulas for Invested, Profit Share, Withdrawn, and Net Payable Balance
  const investedFormula = `=SUMIFS(Transactions!$H$2:$H, Transactions!$I$2:$I, B${nextRow}, Transactions!$F$2:$F, "Capital/Asset")`;
  const profitFormula = `=0`;
  const withdrawnFormula = `=0`;
  const balanceFormula = `=D${nextRow}+E${nextRow}-F${nextRow}`;

  sheet.appendRow([
    newId,
    data.investorName,
    data.assignedProjects || "",
    investedFormula,
    profitFormula,
    withdrawnFormula,
    balanceFormula,
    "Active"
  ]);

  recordAuditLog(user.username, "ADD", "Investors", newId, `Added new investor: ${data.investorName} (Projects: ${data.assignedProjects || "None"})`);

  return buildJsonResponse({ status: "success", message: "Investor added successfully.", id: newId });
}

// ============================================================================
// 6. UI RENDERING FUNCTIONS
// ============================================================================

function renderAllSections() {
  renderKPIs();
  populateFormDropdowns();
  renderTransactionsTable();
  renderProjectsGrid();
  renderDairySection();
  renderLandTable();
  renderInvestorsGrid();
  renderUsersTable();
  renderChangelogTable();
  renderNotifications();
}

/**
 * Calculates and renders overall KPI cards based on authorized transactions
 */
function renderKPIs() {
  const txns = APP_STATE.data.transactions || [];
  let income = 0, expense = 0, capital = 0;

  txns.forEach(t => {
    const amt = Number(t.Amount) || 0;
    if (t.Type === "Income") income += amt;
    else if (t.Type === "Expense") expense += amt;
    else if (t.Type === "Capital/Asset") capital += amt;
  });

  document.getElementById("kpi-income").textContent = `৳ ${income.toLocaleString()}`;
  document.getElementById("kpi-expense").textContent = `৳ ${expense.toLocaleString()}`;
  document.getElementById("kpi-net").textContent = `৳ ${(income - expense).toLocaleString()}`;
  document.getElementById("kpi-capital").textContent = `৳ ${capital.toLocaleString()}`;
}

/**
 * Populates Project/Asset IDs and Categories in Transaction Modal
 */
function populateFormDropdowns() {
  const projSelect = document.getElementById("txn-project-id");
  const catSelect = document.getElementById("txn-category");

  const options = ['<option value="GEN-001">GEN-001 (সাধারণ খামার খরচ)</option>'];
  (APP_STATE.data.projects || []).forEach(p => {
    options.push(`<option value="${p.Project_ID}">${p.Project_ID} — ${p.Project_Name}</option>`);
  });
  (APP_STATE.data.cattle || []).forEach(c => {
    options.push(`<option value="${c.Cattle_ID}">${c.Cattle_ID} — ${c.Tag_Or_Name} (Cow)</option>`);
  });
  (APP_STATE.data.land || []).forEach(l => {
    options.push(`<option value="${l.Field_ID}">${l.Field_ID} — ${l.Field_Name} (Land)</option>`);
  });
  projSelect.innerHTML = options.join("");

  catSelect.innerHTML = (APP_STATE.data.categories || [])
    .map(c => `<option value="${c["Category Name (বাংলা / English)"] || c.Category_Name}">${c["Category Name (বাংলা / English)"] || c.Category_Name}</option>`)
    .join("");
}

/**
 * Renders Transactions Table with Receipt Image Links
 */
function renderTransactionsTable() {
  const tbody = document.getElementById("txn-table-body");
  const rows = (APP_STATE.data.transactions || []).map(t => {
    const badgeClass = t.Type === "Income" ? "bg-success" : (t.Type === "Expense" ? "bg-danger" : "bg-info text-dark");
    const imgBtn = t.Image_URL
      ? `<a href="${t.Image_URL}" target="_blank" class="btn btn-sm btn-outline-info"><i class="bi bi-image"></i></a>`
      : `<span class="text-secondary small">—</span>`;

    return `
      <tr>
        <td>${t.Date}</td>
        <td><span class="badge bg-dark border border-secondary">${t.Project_Or_Asset_ID}</span></td>
        <td>${t.Module}</td>
        <td><span class="badge ${badgeClass}">${t.Type}</span></td>
        <td>${t.Category}</td>
        <td class="fw-bold">৳ ${Number(t.Amount).toLocaleString()}</td>
        <td>${t.Investor_Or_Paid_By}</td>
        <td>${imgBtn}</td>
      </tr>
    `;
  });
  tbody.innerHTML = rows.length ? rows.join("") : `<tr><td colspan="8" class="text-center text-secondary py-3">কোনো লেনদেন পাওয়া যায়নি</td></tr>`;
}

/**
 * Renders Poultry & Crop Batch Cards
 */
function renderProjectsGrid() {
  const grid = document.getElementById("projects-grid");
  const cards = (APP_STATE.data.projects || []).map(p => `
    <div class="col-md-4">
      <div class="card kpi-card p-3 h-100">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="badge bg-purple-subtle text-accent">${p.Project_ID} • ${p.Module_Type}</span>
          <span class="badge bg-success">${p.Status}</span>
        </div>
        <h6 class="fw-bold mb-1">${p.Project_Name}</h6>
        <p class="small text-secondary mb-2">শুরু: ${p.Start_Date} | ইনভেস্টর: ${p.Assigned_Investor}</p>
        <div class="d-flex justify-content-between small border-top border-secondary pt-2 mt-auto">
          <span class="text-success">আয়: ৳${Number(p.Total_Income || 0).toLocaleString()}</span>
          <span class="text-danger">ব্যয়: ৳${Number(p.Total_Expense || 0).toLocaleString()}</span>
          <span class="text-accent fw-bold">লাভ: ৳${Number(p.Net_Profit_Loss || 0).toLocaleString()}</span>
        </div>
      </div>
    </div>
  `);
  grid.innerHTML = cards.length ? cards.join("") : `<div class="col-12 text-secondary">কোনো ব্যাচ পাওয়া যায়নি।</div>`;
}

/**
 * Renders Dairy Cattle Table & Monthly Income/Expense Summary
 */
function renderDairySection() {
  const selectedMonth = document.getElementById("dairy-month-filter").value; // YYYY-MM
  const txns = APP_STATE.data.transactions || [];
  let mInc = 0, mExp = 0;

  txns.forEach(t => {
    const txnMonth = String(t.Date || "").slice(0, 7);
    if (t.Module === "Dairy/Cow" && txnMonth === selectedMonth) {
      if (t.Type === "Income") mInc += Number(t.Amount) || 0;
      if (t.Type === "Expense") mExp += Number(t.Amount) || 0;
    }
  });

  document.getElementById("dairy-monthly-inc").textContent = `৳ ${mInc.toLocaleString()}`;
  document.getElementById("dairy-monthly-exp").textContent = `৳ ${mExp.toLocaleString()}`;
  document.getElementById("dairy-monthly-net").textContent = `৳ ${(mInc - mExp).toLocaleString()}`;

  const tbody = document.getElementById("cattle-table-body");
  const rows = (APP_STATE.data.cattle || []).map(c => `
    <tr>
      <td>${c.Cattle_ID}</td>
      <td class="fw-bold">${c.Tag_Or_Name}</td>
      <td>${c.Breed || "—"}</td>
      <td>${c.Purchase_Date}</td>
      <td class="text-info fw-bold">৳ ${Number(c.Purchase_Price).toLocaleString()}</td>
      <td>${c.Funded_By_Investor}</td>
      <td><span class="badge bg-success">${c.Status}</span></td>
    </tr>
  `);
  tbody.innerHTML = rows.length ? rows.join("") : `<tr><td colspan="7" class="text-center text-secondary py-3">কোনো গরু যুক্ত করা হয়নি</td></tr>`;
}

/**
 * Renders Land/Fields Table with Lease Renewal Button
 */
function renderLandTable() {
  const tbody = document.getElementById("land-table-body");
  const rows = (APP_STATE.data.land || []).map(l => {
    const alertStatus = l.Payment_Alert_Status || "N/A";
    const alertBadge = alertStatus === "OVERDUE" ? "bg-danger"
      : (alertStatus === "DUE SOON" ? "bg-warning text-dark" : "bg-secondary");

    const renewBtn = l.Ownership_Type === "Leased/Rented"
      ? `<button class="btn btn-sm btn-outline-warning" onclick="renewLeasePrompt('${l.Field_ID}', '${l.Field_Name}', ${l.Capital_Or_Rent_Amount})">ভাড়া পরিশোধ</button>`
      : "—";

    return `
      <tr>
        <td>${l.Field_ID}</td>
        <td class="fw-bold">${l.Field_Name}</td>
        <td>${l.Area_Decimal}</td>
        <td>${l.Ownership_Type}</td>
        <td>৳ ${Number(l.Capital_Or_Rent_Amount).toLocaleString()}</td>
        <td>${l.Rent_Cycle}</td>
        <td>${l.Next_Payment_Date || "—"}</td>
        <td><span class="badge ${alertBadge}">${alertStatus}</span></td>
        <td>${renewBtn}</td>
      </tr>
    `;
  });
  tbody.innerHTML = rows.length ? rows.join("") : `<tr><td colspan="9" class="text-center text-secondary py-3">কোনো জমি যুক্ত করা হয়নি</td></tr>`;
}

/**
 * Renders Investors Cards
 */
function renderInvestorsGrid() {
  const grid = document.getElementById("investors-grid");
  const cards = (APP_STATE.data.investors || []).map(inv => `
    <div class="col-md-4">
      <div class="card kpi-card p-3">
        <h6 class="fw-bold text-accent mb-1">${inv.Investor_Name}</h6>
        <p class="small text-secondary mb-2">প্রজেক্ট: ${inv.Assigned_Projects || "N/A"}</p>
        <div class="small">মোট বিনিয়োগ: <strong>৳ ${Number(inv.Total_Invested || 0).toLocaleString()}</strong></div>
        <div class="small text-success">নিট পাওনা ব্যালেন্স: <strong>৳ ${Number(inv.Net_Payable_Balance || 0).toLocaleString()}</strong></div>
      </div>
    </div>
  `);
  grid.innerHTML = cards.length ? cards.join("") : `<div class="col-12 text-secondary">ইনভেস্টর তালিকা খালি আছে।</div>`;
}

/**
 * Renders Admin Users Table
 */
function renderUsersTable() {
  const tbody = document.getElementById("users-table-body");
  tbody.innerHTML = (APP_STATE.data.users || []).map(u => `
    <tr>
      <td>${u.User_ID}</td>
      <td>${u.Name}</td>
      <td>${u.Username}</td>
      <td><span class="badge bg-purple-subtle text-accent">${u.Role}</span></td>
      <td>${u.Allowed_Projects}</td>
      <td><span class="badge bg-success">${u.Status}</span></td>
    </tr>
  `).join("");
}

/**
 * Renders System Changelog Table
 */
function renderChangelogTable() {
  const tbody = document.getElementById("changelog-table-body");
  tbody.innerHTML = (APP_STATE.data.changelog || []).map(v => `
    <tr>
      <td class="fw-bold text-accent">${v.Version}</td>
      <td><span class="badge bg-info text-dark">${v.Update_Type}</span></td>
      <td>${v.Release_Date}</td>
      <td>${v.Module_Affected}</td>
      <td>${v.Change_Summary}</td>
    </tr>
  `).join("");
}

/**
 * Renders Admin Notification Drawer & Unread Counter
 */
function renderNotifications() {
  if (APP_STATE.user.role !== "Admin") return;

  const list = APP_STATE.data.notifications || [];
  const unreadCount = list.filter(n => String(n.Is_Read).toUpperCase() !== "TRUE").length;
  document.getElementById("notif-badge").textContent = unreadCount;

  const container = document.getElementById("notification-list");
  container.innerHTML = list.map(n => {
    const isUnread = String(n.Is_Read).toUpperCase() !== "TRUE";
    const isDue = n.Action_Type === "PAYMENT_DUE";
    return `
      <div class="notif-item ${isUnread ? "unread" : ""} ${isDue ? "due-alert" : ""}">
        <div class="d-flex justify-content-between small text-secondary mb-1">
          <span><strong>${n.Actor_User}</strong> • ${n.Action_Type}</span>
          <span>${n.Timestamp}</span>
        </div>
        <div class="small">${n.Summary}</div>
      </div>
    `;
  }).join("");
}

// ============================================================================
// 7. FORM SUBMISSION HANDLERS
// ============================================================================

async function submitTransactionForm(e) {
  e.preventDefault();
  toggleLoader(true);
  try {
    const fileInput = document.getElementById("txn-image");
    const imageBase64 = fileInput.files[0] ? await fileToBase64(fileInput.files[0]) : "";

    const res = await callApi("addTransaction", {
      date: document.getElementById("txn-date").value,
      module: document.getElementById("txn-module").value,
      projectOrAssetId: document.getElementById("txn-project-id").value,
      type: document.getElementById("txn-type").value,
      amount: document.getElementById("txn-amount").value,
      category: document.getElementById("txn-category").value,
      investorOrPaidBy: document.getElementById("txn-investor").value,
      imageBase64: imageBase64,
      note: document.getElementById("txn-note").value
    });

    if (res.status !== "success") throw new Error(res.message);
    closeModal("addTxnModal");
    e.target.reset();
    setDefaultDates();
    await loadDashboardData();
  } catch (err) {
    alert(err.message);
  } finally {
    toggleLoader(false);
  }
}

async function submitBatchForm(e) {
  e.preventDefault();
  toggleLoader(true);
  try {
    const res = await callApi("addProjectBatch", {
      projectName: document.getElementById("batch-name").value,
      moduleType: document.getElementById("batch-type").value,
      startDate: document.getElementById("batch-date").value,
      initialCountOrArea: document.getElementById("batch-count").value,
      assignedInvestor: document.getElementById("batch-investor").value
    });
    if (res.status !== "success") throw new Error(res.message);
    closeModal("addBatchModal");
    e.target.reset();
    await loadDashboardData();
  } catch (err) {
    alert(err.message);
  } finally {
    toggleLoader(false);
  }
}

async function submitCattleForm(e) {
  e.preventDefault();
  toggleLoader(true);
  try {
    const fileInput = document.getElementById("cow-image");
    const imageBase64 = fileInput.files[0] ? await fileToBase64(fileInput.files[0]) : "";

    const res = await callApi("addCattle", {
      tagOrName: document.getElementById("cow-name").value,
      breed: document.getElementById("cow-breed").value,
      purchaseDate: document.getElementById("cow-date").value,
      purchasePrice: document.getElementById("cow-price").value,
      fundedByInvestor: document.getElementById("cow-investor").value,
      imageBase64: imageBase64
    });
    if (res.status !== "success") throw new Error(res.message);
    closeModal("addCattleModal");
    e.target.reset();
    await loadDashboardData();
  } catch (err) {
    alert(err.message);
  } finally {
    toggleLoader(false);
  }
}

async function submitLandForm(e) {
  e.preventDefault();
  toggleLoader(true);
  try {
    const res = await callApi("addLandField", {
      fieldName: document.getElementById("land-name").value,
      areaDecimal: document.getElementById("land-area").value,
      ownershipType: document.getElementById("land-ownership").value,
      capitalOrRentAmount: document.getElementById("land-amount").value,
      fundedByInvestor: document.getElementById("land-investor").value,
      contractStartDate: document.getElementById("land-start-date").value,
      rentCycle: document.getElementById("land-rent-cycle").value,
      nextPaymentDate: document.getElementById("land-next-payment").value
    });
    if (res.status !== "success") throw new Error(res.message);
    closeModal("addLandModal");
    e.target.reset();
    await loadDashboardData();
  } catch (err) {
    alert(err.message);
  } finally {
    toggleLoader(false);
  }
}

async function renewLeasePrompt(fieldId, fieldName, defaultAmount) {
  const paidBy = prompt(`"${fieldName}"-এর ভাড়া কে পরিশোধ করছেন? (যেমন: Self / Father / Farm Cash)`, "Self");
  if (!paidBy) return;

  toggleLoader(true);
  try {
    const today = new Date().toISOString().split("T")[0];
    const res = await callApi("renewLandLease", {
      fieldId: fieldId,
      paymentDate: today,
      amount: defaultAmount,
      paidBy: paidBy
    });
    if (res.status !== "success") throw new Error(res.message);
    alert(`ভাড়া পরিশোধ সফল! পরবর্তী পেমেন্ট তারিখ: ${res.nextPaymentDate}`);
    await loadDashboardData();
  } catch (err) {
    alert(err.message);
  } finally {
    toggleLoader(false);
  }
}

async function submitUserForm(e) {
  e.preventDefault();
  toggleLoader(true);
  try {
    const passwordHash = await sha256(document.getElementById("new-user-password").value);
    const res = await callApi("addUser", {
      name: document.getElementById("new-user-name").value,
      username: document.getElementById("new-user-username").value,
      passwordHash: passwordHash,
      role: document.getElementById("new-user-role").value,
      allowedProjects: document.getElementById("new-user-projects").value
    });
    if (res.status !== "success") throw new Error(res.message);
    closeModal("addUserModal");
    e.target.reset();
    await loadDashboardData();
  } catch (err) {
    alert(err.message);
  } finally {
    toggleLoader(false);
  }
}

async function submitVersionForm(e) {
  e.preventDefault();
  toggleLoader(true);
  try {
    const res = await callApi("logSystemUpdate", {
      version: document.getElementById("ver-number").value,
      updateType: document.getElementById("ver-type").value,
      moduleAffected: document.getElementById("ver-module").value,
      changeSummary: document.getElementById("ver-summary").value
    });
    if (res.status !== "success") throw new Error(res.message);
    closeModal("addVersionModal");
    e.target.reset();
    await loadDashboardData();
  } catch (err) {
    alert(err.message);
  } finally {
    toggleLoader(false);
  }
}

async function submitInvestorForm(e) {
  e.preventDefault();
  toggleLoader(true);
  try {
    const res = await callApi("addInvestor", {
      investorName: document.getElementById("inv-name").value.trim(),
      assignedProjects: document.getElementById("inv-projects").value.trim()
    });
    if (res.status !== "success") throw new Error(res.message);
    closeModal("addInvestorModal");
    e.target.reset();
    await loadDashboardData();
  } catch (err) {
    alert(err.message);
  } finally {
    toggleLoader(false);
  }
}

// ============================================================================
// 8. UTILITY HELPERS
// ============================================================================

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function toggleLoader(show) {
  document.getElementById("loading-overlay").classList.toggle("d-none", !show);
}

function closeModal(modalId) {
  const modalEl = document.getElementById(modalId);
  const instance = bootstrap.Modal.getInstance(modalEl);
  if (instance) instance.hide();
}