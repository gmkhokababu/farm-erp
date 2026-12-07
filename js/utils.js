/**
 * ============================================================================
 * SHARED UTILITY HELPERS
 * ============================================================================
 */

export function todayISO() {
  return new Date().toISOString().split("T")[0];
}

export function currentMonthISO() {
  return todayISO().slice(0, 7);
}

export function formatMoney(amount) {
  return `৳ ${Number(amount || 0).toLocaleString()}`;
}

export function toggleLoader(show) {
  const loader = document.getElementById("loading-overlay");
  if (loader) loader.classList.toggle("d-none", !show);
}

export function closeModal(modalId) {
  const modalEl = document.getElementById(modalId);
  if (!modalEl) return;
  const instance = bootstrap.Modal.getInstance(modalEl);
  if (instance) instance.hide();
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Injects a module's modal HTML into #modals-root once
 */
export function registerModalHTML(modalId, htmlString) {
  if (!document.getElementById(modalId)) {
    document.getElementById("modals-root").insertAdjacentHTML("beforeend", htmlString);
  }
}