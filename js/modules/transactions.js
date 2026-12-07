/**
 * ============================================================================
 * TRANSACTIONS MODULE (Ledger + Receipt Image Upload)
 * ============================================================================
 */

import { APP_STATE } from "../config.js";
import { callApi } from "../api.js";
import {
  todayISO,
  formatMoney,
  toggleLoader,
  closeModal,
  fileToBase64,
  registerModalHTML
} from "../utils.js";

export function renderTransactionsModule(onSuccess) {
  const container = document.getElementById("tab-transactions");
  container.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h5 class="mb-0 fw-bold">দৈনিক আয়-ব্যয় ও রসিদ</h5>
      <button class="btn btn-purple btn-sm" data-bs-toggle="modal" data-bs-target="#addTxnModal">
        <i class="bi bi-plus-circle me-1"></i> নতুন লেনদেন যোগ করুন
      </button>
    </div>
    <div class="table-responsive custom-table-wrap">
      <table class="table table-dark table-hover align-middle mb-0">
        <thead>
          <tr>
            <th>তারিখ</th>
            <th>প্রজেক্ট / ID</th>
            <th>মডিউল</th>
            <th>ধরন</th>
            <th>খাত</th>
            <th>টাকা</th>
            <th>ইনভেস্টর / পরিশোধকারী</th>
            <th>ছবি</th>
          </tr>
        </thead>
        <tbody id="txn-table-body"></tbody>
      </table>
    </div>
  `;

  registerModalHTML("addTxnModal", `
    <div class="modal fade" id="addTxnModal" tabindex="-1">
      <div class="modal-dialog">
        <form id="txn-form" class="modal-content bg-dark border-secondary">
          <div class="modal-header border-secondary">
            <h5 class="modal-title">নতুন লেনদেন যোগ করুন</h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="row g-2">
              <div class="col-6">
                <label class="form-label small">তারিখ</label>
                <input type="date" id="txn-date" class="form-control custom-input" value="${todayISO()}" required />
              </div>
              <div class="col-6">
                <label class="form-label small">মডিউল</label>
                <select id="txn-module" class="form-select custom-input" required>
                  <option value="Poultry">Poultry (পোল্ট্রি)</option>
                  <option value="Dairy/Cow">Dairy/Cow (গরুর খামার)</option>
                  <option value="Crops/Field">Crops/Field (জমি/ফসল)</option>
                  <option value="General">General (সাধারণ)</option>
                </select>
              </div>
              <div class="col-12">
                <label class="form-label small">প্রজেক্ট / গরু / জমির ID</label>
                <select id="txn-project-id" class="form-select custom-input" required></select>
              </div>
              <div class="col-6">
                <label class="form-label small">ধরন (Type)</label>
                <select id="txn-type" class="form-select custom-input" required>
                  <option value="Expense">Expense (ব্যয়)</option>
                  <option value="Income">Income (আয়)</option>
                  <option value="Capital/Asset">Capital/Asset (মূলধন)</option>
                </select>
              </div>
              <div class="col-6">
                <label class="form-label small">টাকার পরিমাণ</label>
                <input type="number" id="txn-amount" class="form-control custom-input" required />
              </div>
              <div class="col-12">
                <label class="form-label small">খাত (Category)</label>
                <select id="txn-category" class="form-select custom-input" required></select>
              </div>
              <div class="col-12">
                <label class="form-label small">ইনভেস্টর / পরিশোধকারী</label>
                <input type="text" id="txn-investor" class="form-control custom-input" placeholder="Self / Father / Farm Cash" required />
              </div>
              <div class="col-12">
                <label class="form-label small">রসিদ বা ছবি (ঐচ্ছিক)</label>
                <input type="file" id="txn-image" accept="image/*" class="form-control custom-input" />
              </div>
              <div class="col-12">
                <label class="form-label small">নোট</label>
                <input type="text" id="txn-note" class="form-control custom-input" />
              </div>
            </div>
          </div>
          <div class="modal-footer border-secondary">
            <button type="submit" class="btn btn-purple w-100">সেভ করুন</button>
          </div>
        </form>
      </div>
    </div>
  `);

  populateTxnDropdowns();
  renderTxnRows();

  const form = document.getElementById("txn-form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    toggleLoader(true);
    try {
      const file = document.getElementById("txn-image").files[0];
      const imageBase64 = file ? await fileToBase64(file) : "";
      const res = await callApi("addTransaction", {
        date: document.getElementById("txn-date").value,
        module: document.getElementById("txn-module").value,
        projectOrAssetId: document.getElementById("txn-project-id").value,
        type: document.getElementById("txn-type").value,
        amount: document.getElementById("txn-amount").value,
        category: document.getElementById("txn-category").value,
        investorOrPaidBy: document.getElementById("txn-investor").value,
        imageBase64,
        note: document.getElementById("txn-note").value
      });
      if (res.status !== "success") throw new Error(res.message);
      closeModal("addTxnModal");
      form.reset();
      document.getElementById("txn-date").value = todayISO();
      await onSuccess();
    } catch (err) {
      alert(err.message);
    } finally {
      toggleLoader(false);
    }
  };
}

function populateTxnDropdowns() {
  const projSelect = document.getElementById("txn-project-id");
  const catSelect = document.getElementById("txn-category");
  const { projects = [], cattle = [], land = [], categories = [] } = APP_STATE.data || {};

  const projOptions = ['<option value="GEN-001">GEN-001 (সাধারণ খামার)</option>'];
  projects.forEach(p => projOptions.push(`<option value="${p.Project_ID}">${p.Project_ID} — ${p.Project_Name}</option>`));
  cattle.forEach(c => projOptions.push(`<option value="${c.Cattle_ID}">${c.Cattle_ID} — ${c.Tag_Or_Name} (Cow)</option>`));
  land.forEach(l => projOptions.push(`<option value="${l.Field_ID}">${l.Field_ID} — ${l.Field_Name} (Land)</option>`));
  projSelect.innerHTML = projOptions.join("");

  catSelect.innerHTML = categories.map(c => {
    const label = c["Category Name (বাংলা / English)"] || c.Category_Name || "";
    return `<option value="${label}">${label}</option>`;
  }).join("");
}

function renderTxnRows() {
  const tbody = document.getElementById("txn-table-body");
  const txns = APP_STATE.data?.transactions || [];
  if (!txns.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-secondary py-3">কোনো লেনদেন নেই</td></tr>`;
    return;
  }

  tbody.innerHTML = txns.map(t => {
    const badge = t.Type === "Income" ? "bg-success" : (t.Type === "Expense" ? "bg-danger" : "bg-info text-dark");
    const img = t.Image_URL
      ? `<a href="${t.Image_URL}" target="_blank" class="btn btn-sm btn-outline-info"><i class="bi bi-image"></i></a>`
      : `<span class="text-secondary small">—</span>`;
    return `
      <tr>
        <td>${t.Date}</td>
        <td><span class="badge bg-dark border border-secondary">${t.Project_Or_Asset_ID}</span></td>
        <td>${t.Module}</td>
        <td><span class="badge ${badge}">${t.Type}</span></td>
        <td>${t.Category}</td>
        <td class="fw-bold">${formatMoney(t.Amount)}</td>
        <td>${t.Investor_Or_Paid_By}</td>
        <td>${img}</td>
      </tr>
    `;
  }).join("");
}