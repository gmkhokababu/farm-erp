/**
 * ============================================================================
 * API & AUTHENTICATION SERVICE
 * ============================================================================
 */

import { API_CONFIG, APP_STATE } from "./config.js";

/**
 * Generates SHA-256 hex digest from plain text password
 */
export async function sha256(text) {
  const encoder = new TextEncoder();
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Sends authenticated POST requests to Google Apps Script Web App
 */
export async function callApi(action, data = {}) {
  const response = await fetch(API_CONFIG.WEB_APP_URL, {
    method: "POST",
    body: JSON.stringify({
      action,
      auth: APP_STATE.auth,
      data
    })
  });
  return await response.json();
}