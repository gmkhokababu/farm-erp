/**
 * ============================================================================
 * USERS MODULE (Admin-Only User Creation & Project Access Control)
 * ============================================================================
 */

import { APP_STATE } from "../config.js";
import { callApi, sha256 } from "../api.js";
import { toggleLoader, closeModal, registerModalHTML } from "../utils.js";

export function renderUsersModule(onSuccess) {
  if (APP_STATE.user?.role !== "Admin") return;

  const container = document.getElementById("tab-users");
  container.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h5 class="mb-0 fw-bold">ইউজার ম্যানেজমেন্ট (Admin Only)</h5>
      <button class="btn btn-purple btn-sm" data-bs-toggle="modal" data-bs-target="#addUserModal">
        <i class="bi bi-person-plus-fill me-1"></i> নতুন ইউজার যোগ করুন
      </button>
    </div>
    <div class="table-responsive custom-table-wrap">
      <table class="table table-dark table-hover align-middle mb-0">
        <thead><tr><th>ID</th><th>নাম</th><th>Username</th><th>Role</th><th>Allowed Projects</th><th>Status</th></tr></thead>
        <tbody id="users-table-body"></tbody>
      </table>
    </div>
  `;

  registerModalHTML("addUserModal", `
    <div class="modal fade" id="addUserModal" tabindex="-1">
      <div class="modal-dialog">
        <form id="user-form" class="modal-content bg-dark border-secondary">
          <div class="modal-header border-secondary">
            <h5 class="modal-title">নতুন ইউজার তৈরি করুন</h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="mb-2"><label class="form-label small">পূর্ণ নাম</label><input type="text" id="u-name" class="form-control custom-input" required /></div>
            <div class="row g-2 mb-2">
              <div class="col-6"><label class="form-label small">Username</label><input type="text" id="u-username" class="form-control custom-input" required /></div>
              <div class="col-6"><label class="form-label small">Password</label><input type="password" id="u-password" class="form-control custom-input" required /></div>
            </div>
            <div class="mb-2">
              <label class="form-label small">Role</label>
              <select id="u-role" class="form-select custom-input">
                <option value="Investor">Investor</option>
                <option value="Staff">Staff</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            <div class="mb-2">
              <label class="form-label small">Allowed Projects (যেমন: PRJ-001,COW-001 বা ALL)</label>
              <input type="text" id="u-projects" class="form-control custom-input" required />
            </div>
          </div>
          <div class="modal-footer border-secondary"><button type="submit" class="btn btn-purple w-100">তৈরি করুন</button></div>
        </form>
      </div>
    </div>
  `);

  document.getElementById("users-table-body").innerHTML = (APP_STATE.data?.users || []).map(u => `
    <tr>
      <td>${u.User_ID}</td><td>${u.Name}</td><td>${u.Username}</td>
      <td><span class="badge bg-purple-subtle text-accent">${u.Role}</span></td>
      <td>${u.Allowed_Projects}</td><td><span class="badge bg-success">${u.Status}</span></td>
    </tr>
  `).join("");

  const form = document.getElementById("user-form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    toggleLoader(true);
    try {
      const passwordHash = await sha256(document.getElementById("u-password").value);
      const res = await callApi("addUser", {
        name: document.getElementById("u-name").value.trim(),
        username: document.getElementById("u-username").value.trim(),
        passwordHash,
        role: document.getElementById("u-role").value,
        allowedProjects: document.getElementById("u-projects").value.trim()
      });
      if (res.status !== "success") throw new Error(res.message);
      closeModal("addUserModal");
      form.reset();
      await onSuccess();
    } catch (err) {
      alert(err.message);
    } finally {
      toggleLoader(false);
    }
  };
}