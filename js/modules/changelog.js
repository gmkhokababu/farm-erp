/**
 * ============================================================================
 * CHANGELOG MODULE (Major / Minor / Basic Version Tracking)
 * ============================================================================
 */

import { APP_STATE } from "../config.js";
import { callApi } from "../api.js";
import { toggleLoader, closeModal, registerModalHTML } from "../utils.js";

export function renderChangelogModule(onSuccess) {
  const isAdmin = APP_STATE.user?.role === "Admin";
  const container = document.getElementById("tab-changelog");
  container.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5 class="mb-0 fw-bold">সিস্টেম আপডেট ও ভার্সন লগ</h5>
      ${isAdmin ? `<button class="btn btn-outline-info btn-sm" data-bs-toggle="modal" data-bs-target="#addVersionModal"><i class="bi bi-tag me-1"></i> ভার্সন লগ করুন</button>` : ""}
    </div>
    <div class="table-responsive custom-table-wrap">
      <table class="table table-dark table-hover align-middle mb-0">
        <thead><tr><th>Version</th><th>Type</th><th>Date</th><th>Module</th><th>Summary</th></tr></thead>
        <tbody id="changelog-table-body"></tbody>
      </table>
    </div>
  `;

  if (isAdmin) {
    registerModalHTML("addVersionModal", `
      <div class="modal fade" id="addVersionModal" tabindex="-1">
        <div class="modal-dialog">
          <form id="version-form" class="modal-content bg-dark border-secondary">
            <div class="modal-header border-secondary">
              <h5 class="modal-title">নতুন আপডেট ভার্সন রেকর্ড</h5>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <div class="row g-2 mb-2">
                <div class="col-6"><label class="form-label small">Version</label><input type="text" id="v-num" class="form-control custom-input" placeholder="v2.1.0" required /></div>
                <div class="col-6">
                  <label class="form-label small">Update Type</label>
                  <select id="v-type" class="form-select custom-input">
                    <option value="Basic/Patch">Basic / Patch</option>
                    <option value="Minor">Minor</option>
                    <option value="Major">Major</option>
                  </select>
                </div>
              </div>
              <div class="mb-2"><label class="form-label small">Module</label><input type="text" id="v-mod" class="form-control custom-input" required /></div>
              <div class="mb-2"><label class="form-label small">Summary</label><textarea id="v-sum" class="form-control custom-input" rows="2" required></textarea></div>
            </div>
            <div class="modal-footer border-secondary"><button type="submit" class="btn btn-purple w-100">সেভ করুন</button></div>
          </form>
        </div>
      </div>
    `);

    const form = document.getElementById("version-form");
    form.onsubmit = async (e) => {
      e.preventDefault();
      toggleLoader(true);
      try {
        const res = await callApi("logSystemUpdate", {
          version: document.getElementById("v-num").value.trim(),
          updateType: document.getElementById("v-type").value,
          moduleAffected: document.getElementById("v-mod").value.trim(),
          changeSummary: document.getElementById("v-sum").value.trim()
        });
        if (res.status !== "success") throw new Error(res.message);
        closeModal("addVersionModal");
        form.reset();
        await onSuccess();
      } catch (err) {
        alert(err.message);
      } finally {
        toggleLoader(false);
      }
    };
  }

  document.getElementById("changelog-table-body").innerHTML = (APP_STATE.data?.changelog || []).map(v => `
    <tr>
      <td class="fw-bold text-accent">${v.Version}</td>
      <td><span class="badge bg-info text-dark">${v.Update_Type}</span></td>
      <td>${v.Release_Date}</td>
      <td>${v.Module_Affected}</td>
      <td>${v.Change_Summary}</td>
    </tr>
  `).join("");
}