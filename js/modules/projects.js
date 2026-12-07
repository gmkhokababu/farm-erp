/**
 * ============================================================================
 * PROJECTS & BATCHES MODULE (Batch-based Poultry & Crops)
 * ============================================================================
 */

import { APP_STATE } from "../config.js";
import { callApi } from "../api.js";
import { todayISO, formatMoney, toggleLoader, closeModal, registerModalHTML } from "../utils.js";

export function renderProjectsModule(onSuccess) {
  const container = document.getElementById("tab-projects");
  container.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5 class="mb-0 fw-bold">ব্যাচভিত্তিক প্রজেক্ট (Poultry & Crops)</h5>
      <button class="btn btn-purple btn-sm" data-bs-toggle="modal" data-bs-target="#addBatchModal">
        <i class="bi bi-plus-circle me-1"></i> নতুন ব্যাচ যোগ করুন
      </button>
    </div>
    <div class="row g-3" id="projects-grid"></div>
  `;

  registerModalHTML("addBatchModal", `
    <div class="modal fade" id="addBatchModal" tabindex="-1">
      <div class="modal-dialog">
        <form id="batch-form" class="modal-content bg-dark border-secondary">
          <div class="modal-header border-secondary">
            <h5 class="modal-title">নতুন ব্যাচ তৈরি করুন</h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small">ব্যাচের নাম</label>
              <input type="text" id="batch-name" class="form-control custom-input" required />
            </div>
            <div class="mb-2">
              <label class="form-label small">ধরন</label>
              <select id="batch-type" class="form-select custom-input">
                <option value="Poultry">Poultry</option>
                <option value="Crops/Field">Crops/Field</option>
              </select>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small">শুরুর তারিখ</label>
                <input type="date" id="batch-date" class="form-control custom-input" value="${todayISO()}" required />
              </div>
              <div class="col-6">
                <label class="form-label small">সংখ্যা / পরিমাণ</label>
                <input type="text" id="batch-count" class="form-control custom-input" required />
              </div>
            </div>
            <div class="mb-2">
              <label class="form-label small">ইনভেস্টর</label>
              <input type="text" id="batch-investor" class="form-control custom-input" required />
            </div>
          </div>
          <div class="modal-footer border-secondary">
            <button type="submit" class="btn btn-purple w-100">ব্যাচ চালু করুন</button>
          </div>
        </form>
      </div>
    </div>
  `);

  const grid = document.getElementById("projects-grid");
  const list = APP_STATE.data?.projects || [];
  grid.innerHTML = list.length ? list.map(p => `
    <div class="col-md-4">
      <div class="card kpi-card p-3 h-100">
        <div class="d-flex justify-content-between mb-2">
          <span class="badge bg-purple-subtle text-accent">${p.Project_ID} • ${p.Module_Type}</span>
          <span class="badge bg-success">${p.Status}</span>
        </div>
        <h6 class="fw-bold mb-1">${p.Project_Name}</h6>
        <p class="small text-secondary mb-2">শুরু: ${p.Start_Date} | ইনভেস্টর: ${p.Assigned_Investor}</p>
        <div class="d-flex justify-content-between small border-top border-secondary pt-2 mt-auto">
          <span class="text-success">আয়: ${formatMoney(p.Total_Income)}</span>
          <span class="text-danger">ব্যয়: ${formatMoney(p.Total_Expense)}</span>
          <span class="text-accent fw-bold">লাভ: ${formatMoney(p.Net_Profit_Loss)}</span>
        </div>
      </div>
    </div>
  `).join("") : `<div class="col-12 text-secondary">কোনো ব্যাচ নেই।</div>`;

  const form = document.getElementById("batch-form");
  form.onsubmit = async (e) => {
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
      form.reset();
      await onSuccess();
    } catch (err) {
      alert(err.message);
    } finally {
      toggleLoader(false);
    }
  };
}