/**
 * ============================================================================
 * LAND & FIELDS MODULE (Purchased, Mortgaged, Leased + Payment Reminders)
 * ============================================================================
 */

import { APP_STATE } from "../config.js";
import { callApi } from "../api.js";
import { todayISO, formatMoney, toggleLoader, closeModal, registerModalHTML } from "../utils.js";

export function renderLandModule(onSuccess) {
  const container = document.getElementById("tab-land");
  container.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5 class="mb-0 fw-bold">জমি ও লিজ/বন্ধক ব্যবস্থাপনা</h5>
      <button class="btn btn-purple btn-sm" data-bs-toggle="modal" data-bs-target="#addLandModal">
        <i class="bi bi-plus-circle me-1"></i> নতুন জমি যোগ করুন
      </button>
    </div>
    <div class="table-responsive custom-table-wrap">
      <table class="table table-dark table-hover align-middle mb-0">
        <thead>
          <tr><th>ID</th><th>জমির নাম</th><th>শতাংশ</th><th>ধরন</th><th>টাকা</th><th>ভাড়ার সিস্টেম</th><th>পরবর্তী পেমেন্ট</th><th>অ্যালার্ট</th><th>অ্যাকশন</th></tr>
        </thead>
        <tbody id="land-table-body"></tbody>
      </table>
    </div>
  `;

  registerModalHTML("addLandModal", `
    <div class="modal fade" id="addLandModal" tabindex="-1">
      <div class="modal-dialog">
        <form id="land-form" class="modal-content bg-dark border-secondary">
          <div class="modal-header border-secondary">
            <h5 class="modal-title">নতুন জমি যোগ করুন</h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="row g-2 mb-2">
              <div class="col-8"><label class="form-label small">জমির নাম</label><input type="text" id="land-name" class="form-control custom-input" required /></div>
              <div class="col-4"><label class="form-label small">শতাংশ</label><input type="number" step="0.01" id="land-area" class="form-control custom-input" required /></div>
            </div>
            <div class="mb-2">
              <label class="form-label small">মালিকানার ধরন</label>
              <select id="land-ownership" class="form-select custom-input" required>
                <option value="Purchased">কেনা (Purchased)</option>
                <option value="Mortgaged">বন্ধকী (Mortgaged)</option>
                <option value="Leased/Rented">ভাড়া (Leased/Rented)</option>
              </select>
            </div>
            <div class="row g-2 mb-2">
              <div class="col-6"><label class="form-label small">টাকার পরিমাণ (৳)</label><input type="number" id="land-amount" class="form-control custom-input" required /></div>
              <div class="col-6"><label class="form-label small">ইনভেস্টর</label><input type="text" id="land-investor" class="form-control custom-input" required /></div>
            </div>
            <div class="mb-2">
              <label class="form-label small">শুরুর তারিখ</label>
              <input type="date" id="land-start-date" class="form-control custom-input" value="${todayISO()}" required />
            </div>
            <div id="lease-fields-box" class="border border-secondary rounded p-2 mt-2 d-none">
              <div class="row g-2">
                <div class="col-6">
                  <label class="form-label small text-warning">ভাড়ার ধরন</label>
                  <select id="land-rent-cycle" class="form-select custom-input">
                    <option value="Seasonal">সিজনভিত্তিক (Seasonal)</option>
                    <option value="Yearly">বাৎসরিক (Yearly)</option>
                  </select>
                </div>
                <div class="col-6">
                  <label class="form-label small text-warning">পরবর্তী পেমেন্ট তারিখ</label>
                  <input type="date" id="land-next-payment" class="form-control custom-input" />
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer border-secondary"><button type="submit" class="btn btn-purple w-100">সেভ করুন</button></div>
        </form>
      </div>
    </div>
  `);

  const ownSelect = document.getElementById("land-ownership");
  ownSelect.onchange = () => {
    const isLeased = ownSelect.value === "Leased/Rented";
    document.getElementById("lease-fields-box").classList.toggle("d-none", !isLeased);
    document.getElementById("land-next-payment").required = isLeased;
  };

  const tbody = document.getElementById("land-table-body");
  const lands = APP_STATE.data?.land || [];
  tbody.innerHTML = lands.length ? lands.map(l => {
    const st = l.Payment_Alert_Status || "N/A";
    const badge = st === "OVERDUE" ? "bg-danger" : (st === "DUE SOON" ? "bg-warning text-dark" : "bg-secondary");
    const btn = l.Ownership_Type === "Leased/Rented"
      ? `<button class="btn btn-sm btn-outline-warning renew-lease-btn" data-id="${l.Field_ID}" data-name="${l.Field_Name}" data-amt="${l.Capital_Or_Rent_Amount}">ভাড়া দিন</button>`
      : "—";
    return `
      <tr>
        <td>${l.Field_ID}</td>
        <td class="fw-bold">${l.Field_Name}</td>
        <td>${l.Area_Decimal}</td>
        <td>${l.Ownership_Type}</td>
        <td>${formatMoney(l.Capital_Or_Rent_Amount)}</td>
        <td>${l.Rent_Cycle}</td>
        <td>${l.Next_Payment_Date || "—"}</td>
        <td><span class="badge ${badge}">${st}</span></td>
        <td>${btn}</td>
      </tr>
    `;
  }).join("") : `<tr><td colspan="9" class="text-center text-secondary py-3">কোনো জমি নেই</td></tr>`;

  document.querySelectorAll(".renew-lease-btn").forEach(btn => {
    btn.onclick = async () => {
      const paidBy = prompt(`"${btn.dataset.name}"-এর ভাড়া কে দিয়েছেন?`, "Self");
      if (!paidBy) return;
      toggleLoader(true);
      try {
        const res = await callApi("renewLandLease", {
          fieldId: btn.dataset.id,
          paymentDate: todayISO(),
          amount: btn.dataset.amt,
          paidBy
        });
        if (res.status !== "success") throw new Error(res.message);
        alert(`পরবর্তী পেমেন্ট তারিখ আপডেট হয়েছে: ${res.nextPaymentDate}`);
        await onSuccess();
      } catch (err) {
        alert(err.message);
      } finally {
        toggleLoader(false);
      }
    };
  });

  const form = document.getElementById("land-form");
  form.onsubmit = async (e) => {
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
      form.reset();
      await onSuccess();
    } catch (err) {
      alert(err.message);
    } finally {
      toggleLoader(false);
    }
  };
}