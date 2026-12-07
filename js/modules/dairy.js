/**
 * ============================================================================
 * DAIRY CATTLE MODULE (Cattle Purchase Capital + Monthly Accounting)
 * ============================================================================
 */

import { APP_STATE } from "../config.js";
import { callApi } from "../api.js";
import {
  todayISO,
  currentMonthISO,
  formatMoney,
  toggleLoader,
  closeModal,
  fileToBase64,
  registerModalHTML
} from "../utils.js";

export function renderDairyModule(onSuccess) {
  const container = document.getElementById("tab-cattle");
  container.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h5 class="mb-0 fw-bold">গরুর খামার ও মাসিক হিসাব</h5>
      <div class="d-flex gap-2">
        <input type="month" id="dairy-month-filter" class="form-control form-control-sm custom-input" value="${currentMonthISO()}" />
        <button class="btn btn-purple btn-sm text-nowrap" data-bs-toggle="modal" data-bs-target="#addCattleModal">
          <i class="bi bi-plus-circle me-1"></i> নতুন গরু যোগ করুন
        </button>
      </div>
    </div>
    <div class="row g-3 mb-3">
      <div class="col-4"><div class="card kpi-card p-2 text-center"><span class="small text-secondary">মাসিক আয়</span><strong class="text-success" id="dairy-m-inc">৳ 0</strong></div></div>
      <div class="col-4"><div class="card kpi-card p-2 text-center"><span class="small text-secondary">মাসিক ব্যয়</span><strong class="text-danger" id="dairy-m-exp">৳ 0</strong></div></div>
      <div class="col-4"><div class="card kpi-card p-2 text-center"><span class="small text-secondary">মাসিক নিট</span><strong class="text-accent" id="dairy-m-net">৳ 0</strong></div></div>
    </div>
    <div class="table-responsive custom-table-wrap">
      <table class="table table-dark table-hover align-middle mb-0">
        <thead>
          <tr><th>ID</th><th>নাম / ট্যাগ</th><th>জাত</th><th>ক্রয়ের তারিখ</th><th>ক্রয়মূল্য</th><th>ইনভেস্টর</th><th>অবস্থা</th></tr>
        </thead>
        <tbody id="cattle-table-body"></tbody>
      </table>
    </div>
  `;

  registerModalHTML("addCattleModal", `
    <div class="modal fade" id="addCattleModal" tabindex="-1">
      <div class="modal-dialog">
        <form id="cattle-form" class="modal-content bg-dark border-secondary">
          <div class="modal-header border-secondary">
            <h5 class="modal-title">নতুন গরু যোগ করুন</h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="mb-2">
              <label class="form-label small">গরুর নাম / ট্যাগ</label>
              <input type="text" id="cow-name" class="form-control custom-input" required />
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6"><label class="form-label small">জাত</label><input type="text" id="cow-breed" class="form-control custom-input" /></div>
              <div class="col-6"><label class="form-label small">ক্রয়ের তারিখ</label><input type="date" id="cow-date" class="form-control custom-input" value="${todayISO()}" required /></div>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6"><label class="form-label small">ক্রয়মূল্য (৳)</label><input type="number" id="cow-price" class="form-control custom-input" required /></div>
              <div class="col-6"><label class="form-label small">ইনভেস্টর</label><input type="text" id="cow-investor" class="form-control custom-input" required /></div>
            </div>
            <div class="mb-2"><label class="form-label small">ছবি (ঐচ্ছিক)</label><input type="file" id="cow-image" accept="image/*" class="form-control custom-input" /></div>
          </div>
          <div class="modal-footer border-secondary"><button type="submit" class="btn btn-purple w-100">সেভ করুন</button></div>
        </form>
      </div>
    </div>
  `);

  const monthInput = document.getElementById("dairy-month-filter");
  monthInput.onchange = () => updateDairyMonthlySummary(monthInput.value);
  updateDairyMonthlySummary(monthInput.value);

  const tbody = document.getElementById("cattle-table-body");
  const cattle = APP_STATE.data?.cattle || [];
  tbody.innerHTML = cattle.length ? cattle.map(c => `
    <tr>
      <td>${c.Cattle_ID}</td>
      <td class="fw-bold">${c.Tag_Or_Name}</td>
      <td>${c.Breed || "—"}</td>
      <td>${c.Purchase_Date}</td>
      <td class="text-info fw-bold">${formatMoney(c.Purchase_Price)}</td>
      <td>${c.Funded_By_Investor}</td>
      <td><span class="badge bg-success">${c.Status}</span></td>
    </tr>
  `).join("") : `<tr><td colspan="7" class="text-center text-secondary py-3">কোনো গরু নেই</td></tr>`;

  const form = document.getElementById("cattle-form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    toggleLoader(true);
    try {
      const file = document.getElementById("cow-image").files[0];
      const imageBase64 = file ? await fileToBase64(file) : "";
      const res = await callApi("addCattle", {
        tagOrName: document.getElementById("cow-name").value,
        breed: document.getElementById("cow-breed").value,
        purchaseDate: document.getElementById("cow-date").value,
        purchasePrice: document.getElementById("cow-price").value,
        fundedByInvestor: document.getElementById("cow-investor").value,
        imageBase64
      });
      if (res.status !== "success") throw new Error(res.message);
      closeModal("addCattleModal");
      form.reset();
      await onSuccess();
    } catch (err) {
      alert(err.message);
    } finally {
      toggleLoader(false);
    }
  };
}

function updateDairyMonthlySummary(month) {
  let inc = 0, exp = 0;
  (APP_STATE.data?.transactions || []).forEach(t => {
    if (t.Module === "Dairy/Cow" && String(t.Date || "").startsWith(month)) {
      if (t.Type === "Income") inc += Number(t.Amount) || 0;
      if (t.Type === "Expense") exp += Number(t.Amount) || 0;
    }
  });
  document.getElementById("dairy-m-inc").textContent = formatMoney(inc);
  document.getElementById("dairy-m-exp").textContent = formatMoney(exp);
  document.getElementById("dairy-m-net").textContent = formatMoney(inc - exp);
}