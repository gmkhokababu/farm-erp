/**
 * ============================================================================
 * MAIN APPLICATION CONTROLLER (Entry Point)
 * ============================================================================
 */

import { API_CONFIG, APP_STATE } from "./config.js";
import { callApi, sha256 } from "./api.js";
import { formatMoney, toggleLoader } from "./utils.js";
import { renderTransactionsModule } from "./modules/transactions.js";
import { renderProjectsModule } from "./modules/projects.js";
import { renderDairyModule } from "./modules/dairy.js";
import { renderLandModule } from "./modules/land.js";
import { renderInvestorsModule } from "./modules/investors.js";
import { renderUsersModule } from "./modules/users.js";
import { renderChangelogModule } from "./modules/changelog.js";

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("login-form").addEventListener("submit", handleLogin);
  document.getElementById("logout-btn").addEventListener("click", handleLogout);
  document.getElementById("refresh-btn").addEventListener("click", refreshDashboard);
  document.getElementById("mark-all-read-btn").addEventListener("click", markAllNotificationsRead);

  const saved = localStorage.getItem(API_CONFIG.STORAGE_KEY);
  if (saved) {
    APP_STATE.auth = JSON.parse(saved);
    refreshDashboard();
  }
});

async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  const remember = document.getElementById("remember-me").checked;
  const errBox = document.getElementById("login-error");

  errBox.classList.add("d-none");
  toggleLoader(true);

  try {
    APP_STATE.auth = { username, passwordHash: await sha256(password) };
    const res = await callApi("login", {});
    if (res.status !== "success") throw new Error(res.message || "লগইন ব্যর্থ হয়েছে।");
    if (remember) localStorage.setItem(API_CONFIG.STORAGE_KEY, JSON.stringify(APP_STATE.auth));
    await refreshDashboard();
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove("d-none");
  } finally {
    toggleLoader(false);
  }
}

function handleLogout() {
  localStorage.removeItem(API_CONFIG.STORAGE_KEY);
  APP_STATE.auth = null;
  APP_STATE.user = null;
  APP_STATE.data = null;
  document.getElementById("app-view").classList.add("d-none");
  document.getElementById("login-view").classList.remove("d-none");
}

async function refreshDashboard() {
  toggleLoader(true);
  try {
    const res = await callApi("getDashboardData", {});
    if (res.status !== "success") {
      handleLogout();
      return;
    }

    APP_STATE.user = res.user;
    APP_STATE.data = res.data;

    document.getElementById("login-view").classList.add("d-none");
    document.getElementById("app-view").classList.remove("d-none");

    document.getElementById("nav-version").textContent = res.version || API_CONFIG.APP_VERSION;
    document.getElementById("nav-user-name").textContent = res.user.name;
    document.getElementById("nav-user-role").textContent = `Role: ${res.user.role}`;

    const isAdmin = res.user.role === "Admin";
    document.querySelectorAll(".admin-only").forEach(el => el.classList.toggle("d-none", !isAdmin));
    document.getElementById("notif-toggle-btn").classList.toggle("d-none", !isAdmin);

    renderKPIs();
    renderNotifications();
    renderTransactionsModule(refreshDashboard);
    renderProjectsModule(refreshDashboard);
    renderDairyModule(refreshDashboard);
    renderLandModule(refreshDashboard);
    renderInvestorsModule(refreshDashboard);
    renderUsersModule(refreshDashboard);
    renderChangelogModule(refreshDashboard);
  } catch (err) {
    alert("ডাটা লোড করতে সমস্যা হয়েছে: " + err.message);
  } finally {
    toggleLoader(false);
  }
}

function renderKPIs() {
  let inc = 0, exp = 0, cap = 0;
  (APP_STATE.data?.transactions || []).forEach(t => {
    const amt = Number(t.Amount) || 0;
    if (t.Type === "Income") inc += amt;
    else if (t.Type === "Expense") exp += amt;
    else if (t.Type === "Capital/Asset") cap += amt;
  });

  document.getElementById("kpi-container").innerHTML = `
    <div class="col-6 col-md-3"><div class="card kpi-card p-3"><div class="small text-secondary">মোট আয়</div><h4 class="fw-bold text-success mt-1 mb-0">${formatMoney(inc)}</h4></div></div>
    <div class="col-6 col-md-3"><div class="card kpi-card p-3"><div class="small text-secondary">মোট ব্যয়</div><h4 class="fw-bold text-danger mt-1 mb-0">${formatMoney(exp)}</h4></div></div>
    <div class="col-6 col-md-3"><div class="card kpi-card p-3"><div class="small text-secondary">নিট লাভ / ক্ষতি</div><h4 class="fw-bold text-accent mt-1 mb-0">${formatMoney(inc - exp)}</h4></div></div>
    <div class="col-6 col-md-3"><div class="card kpi-card p-3"><div class="small text-secondary">মূলধন ও সম্পদ</div><h4 class="fw-bold text-info mt-1 mb-0">${formatMoney(cap)}</h4></div></div>
  `;
}

function renderNotifications() {
  if (APP_STATE.user?.role !== "Admin") return;
  const list = APP_STATE.data?.notifications || [];
  const unread = list.filter(n => String(n.Is_Read).toUpperCase() !== "TRUE").length;
  document.getElementById("notif-badge").textContent = unread;

  document.getElementById("notification-list").innerHTML = list.map(n => {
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

async function markAllNotificationsRead() {
  toggleLoader(true);
  try {
    await callApi("markNotificationRead", { markAll: true });
    await refreshDashboard();
  } finally {
    toggleLoader(false);
  }
}