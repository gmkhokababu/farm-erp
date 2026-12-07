/**
 * ============================================================================
 * INVESTORS MODULE (Multi-Investor Management & Balances)
 * ============================================================================
 */

import { APP_STATE } from "../config.js";
import { callApi } from "../api.js";
import { formatMoney, toggleLoader, closeModal, registerModalHTML } from "../utils.js";

export function renderInvestorsModule(onSuccess) {
  const isAdmin = APP_STATE.user?.role === "Admin";
  const container = document.getElementById("tab-investors");
  container.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5 class="mb-0 fw-bold">ইনভেস্টর ভিত্তিক হিসাব</h5>
      ${isAdmin ? `<button class="btn btn-purple btn-sm" data-bs-toggle="modal" data-bs-target="#addInvestorModal"><i class="bi bi-person-plus me-1"></i> নতুন ইনভেস্টর যোগ করুন</button>` : ""}
    </div>
    <div class="row g-3" id="investors-grid"></div>
  `;

  if (isAdmin) {
    registerModalHTML("addInvestorModal", `
      <div class="modal fade" id="addInvestorModal" tabindex="-1">
        <div class="modal-dialog">
          <form id="investor-form" class="modal-content bg-dark border-secondary">
            <div class="modal-header border-secondary">
              <h5 class="modal-title">নতুন ইনভেস্টর যোগ করুন</h5>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <div class="mb-2">
                <label class="form-label small">ইনভেস্টরের নাম</label>
                <input type="text" id="inv-name" class="form-control custom-input" required />
              </div>
              <div class="mb-2">
                <label class="form-label small">প্রজেক্ট ID (কমা দিয়ে, যেমন: PRJ-001,FLD-001)</label>
                <input type="text" id="inv-projects" class="form-control custom-input" />
              </div>
            </div>
            <div class="modal-footer border-secondary"><button type="submit" class="btn btn-purple w-100">সেভ করুন</button></div>
          </form>
        </div>
      </div>
    `);

    const form = document.getElementById("investor-form");
    form.onsubmit = async (e) => {
      e.preventDefault();
      toggleLoader(true);
      try {
        const res = await callApi("addInvestor", {
          investorName: document.getElementById("inv-name").value.trim(),
          assignedProjects: document.getElementById("inv-projects").value.trim()
        });
        if (res.status !== "success") throw new Error(res.message);
        closeModal("addInvestorModal");
        form.reset();
        await onSuccess();
      } catch (err) {
        alert(err.message);
      } finally {
        toggleLoader(false);
      }
    };
  }

  const grid = document.getElementById("investors-grid");
  const list = APP_STATE.data?.investors || [];
  grid.innerHTML = list.length ? list.map(inv => `
    <div class="col-md-4">
      <div class="card kpi-card p-3">
        <h6 class="fw-bold text-accent mb-1">${inv.Investor_Name}</h6>
        <p class="small text-secondary mb-2">প্রজেক্ট: ${inv.Assigned_Projects || "N/A"}</p>
        <div class="small">মোট বিনিয়োগ: <strong>${formatMoney(inv.Total_Invested)}</strong></div>
        <div class="small text-success">নিট পাওনা: <strong>${formatMoney(inv.Net_Payable_Balance)}</strong></div>
      </div>
    </div>
  `).join("") : `<div class="col-12 text-secondary">কোনো ইনভেস্টর নেই।</div>`;
}