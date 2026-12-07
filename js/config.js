/**
 * ============================================================================
 * CONFIGURATION & GLOBAL STATE
 * ============================================================================
 */

export const API_CONFIG = {
  WEB_APP_URL: "https://script.google.com/macros/s/AKfycbyuc7UOl_nZbG_JjmNdfO-gU4qAqPpvw4GW06dBFNMm_2ftIWDRB3x1u1HKdQD5mZgy/exec",
  STORAGE_KEY: "farm_erp_session_v2",
  APP_VERSION: "v2.0.0"
};

export const APP_STATE = {
  auth: null, // { username, passwordHash }
  user: null, // { userId, username, name, role, allowedProjects, canAddUsers }
  data: null  // Dashboard data returned by Apps Script
};