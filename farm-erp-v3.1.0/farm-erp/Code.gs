/**
 * ============================================================================
 *  FARM ERP  -  Google Apps Script backend  (Code.gs)
 *  Google Sheets = database  |  Google Drive = receipt images
 *
 *  Deploy as Web App:  Execute as: Me   |   Who has access: Anyone
 *  Run  setupDatabase()  ONCE from the editor to create all tabs + seed data.
 *
 *  Request format (POST, Content-Type: text/plain to avoid CORS pre-flight):
 *     { "action": "...", "auth": { "username": "...", "token": "..." }, "data": { ... } }
 *  Response format:
 *     { "status": "success", ... }  |  { "status": "error", "code": "...", "message": "...", "references": [...] }
 * ============================================================================
 */

var CONFIG = {
  SESSION_TTL: 21600,            // 6 hours (CacheService maximum)
  IMAGE_FOLDER: 'Farm_ERP_Receipts_Images',
  LEASE_ALERT_DAYS: 15,
  MAX_LOGIN_FAILS: 5,
  LOGIN_LOCK_SECONDS: 300,
  MAX_IMAGE_BYTES: 6 * 1024 * 1024,
  LOG_LIMIT: 300
};

/* ------------------------------------------------------------------ SCHEMA */
var SCHEMA = {
  Users: ['User_ID', 'Username', 'Name', 'Role', 'Password_Hash', 'Allowed_Projects', 'Can_Add_Users', 'Status', 'Profit_Share_Percent'],
  Projects_Batches: ['Project_ID', 'Project_Name', 'Module_Type', 'Tracking_Mode', 'Start_Date', 'Initial_Count_Or_Area', 'Assigned_Investor', 'Status', 'Total_Income', 'Total_Expense', 'Net_Profit_Loss', 'Notes'],
  Dairy_Cattle: ['Cattle_ID', 'Tag_Or_Name', 'Breed', 'Purchase_Date', 'Purchase_Price', 'Funded_By_Investor', 'Status', 'Notes'],
  Land_Fields: ['Field_ID', 'Field_Name', 'Area_Decimal', 'Ownership_Type', 'Capital_Or_Rent_Amount', 'Funded_By_Investor', 'Rent_Cycle', 'Contract_Start_Date', 'Next_Payment_Date', 'Payment_Alert_Status', 'Status', 'Notes'],
  Investors: ['Investor_Name', 'Assigned_Projects', 'Profit_Share_Percent', 'Total_Invested', 'Profit_Share', 'Withdrawn', 'Net_Payable_Balance', 'Status'],
  Transactions: ['Txn_ID', 'Date', 'Month_Year', 'Project_Or_Asset_ID', 'Module', 'Type', 'Category', 'Amount', 'Investor_Or_Paid_By', 'Settlement_Status', 'Image_URL', 'Added_By', 'Note'],
  Categories: ['Category_Name', 'Module', 'Type'],
  Logs_Notifications: ['Log_ID', 'Timestamp', 'Actor_User', 'Action_Type', 'Target_Module', 'Record_ID', 'Summary', 'Is_Read'],
  System_Changelog: ['Version', 'Update_Type', 'Date', 'Module_Affected', 'Change_Summary', 'Updated_By']
};

/** Live formula columns (never written by the API; rebuilt per appended row). */
var FORMULAS = {
  Projects_Batches: {
    Total_Income: function (r) { return '=SUMIFS(Transactions!$H:$H,Transactions!$D:$D,$A' + r + ',Transactions!$F:$F,"Income")'; },
    Total_Expense: function (r) { return '=SUMIFS(Transactions!$H:$H,Transactions!$D:$D,$A' + r + ',Transactions!$F:$F,"Expense")'; },
    Net_Profit_Loss: function (r) { return '=I' + r + '-J' + r; }
  },
  Land_Fields: {
    Payment_Alert_Status: function (r) {
      return '=IF(OR(G' + r + '="N/A",G' + r + '="",I' + r + '=""),"N/A",IF(I' + r + '<TODAY(),"OVERDUE",IF(I' + r + '-TODAY()<=' + CONFIG.LEASE_ALERT_DAYS + ',"DUE SOON","OK")))';
    }
  },
  Investors: {
    Total_Invested: function (r) { return '=SUMIFS(Transactions!$H:$H,Transactions!$I:$I,$A' + r + ',Transactions!$F:$F,"Capital/Asset")'; },
    Profit_Share: function (r) { return '=SUMIFS(Projects_Batches!$K:$K,Projects_Batches!$G:$G,$A' + r + ')*$C' + r + '/100'; },
    Withdrawn: function (r) { return '=SUMIFS(Transactions!$H:$H,Transactions!$I:$I,$A' + r + ',Transactions!$G:$G,"Investor Withdrawal")'; },
    Net_Payable_Balance: function (r) { return '=D' + r + '+E' + r + '-F' + r; }
  },
  Transactions: {
    Month_Year: function (r) { return '=IF(B' + r + '="","",TEXT(B' + r + ',"YYYY-MM"))'; }
  }
};

var DATE_FIELDS = { Start_Date: 1, Purchase_Date: 1, Contract_Start_Date: 1, Next_Payment_Date: 1, Date: 1, Timestamp: 1 };
var NUMBER_FIELDS = { Initial_Count_Or_Area: 1, Purchase_Price: 1, Area_Decimal: 1, Capital_Or_Rent_Amount: 1, Profit_Share_Percent: 1, Amount: 1 };
var BOOL_FIELDS = { Can_Add_Users: 1, Is_Read: 1 };
var TEXT_FIELDS = { Version: 1 };

var ROLES = ['Admin', 'ManagingPartner', 'Investor', 'Staff'];
var COMPANY = 'Company';

/* --------------------------------------------------------- ENTITY REGISTRY */
var ENT = {
  project: {
    sheet: 'Projects_Batches', key: 'Project_ID', prefix: 'PRJ', label: 'Batches', scoped: true, nameOf: 'Project_Name',
    required: ['Project_Name', 'Module_Type', 'Start_Date'],
    enums: { Module_Type: ['Poultry', 'Crops/Field'], Tracking_Mode: ['Batch-based'], Status: ['Running', 'Completed', 'Paused'] },
    defaults: { Tracking_Mode: 'Batch-based', Status: 'Running' },
    investorFields: ['Assigned_Investor']
  },
  cattle: {
    sheet: 'Dairy_Cattle', key: 'Cattle_ID', prefix: 'COW', label: 'Dairy', scoped: true, nameOf: 'Tag_Or_Name',
    required: ['Tag_Or_Name'],
    enums: { Status: ['Active', 'Sold', 'Deceased'] },
    defaults: { Status: 'Active' },
    investorFields: ['Funded_By_Investor']
  },
  land: {
    sheet: 'Land_Fields', key: 'Field_ID', prefix: 'FLD', label: 'Land', scoped: true, nameOf: 'Field_Name',
    required: ['Field_Name', 'Ownership_Type'],
    enums: { Ownership_Type: ['Purchased', 'Mortgaged', 'Leased/Rented'], Rent_Cycle: ['Seasonal', 'Yearly', 'N/A'], Status: ['Active', 'Closed'] },
    defaults: { Rent_Cycle: 'N/A', Status: 'Active' },
    investorFields: ['Funded_By_Investor']
  },
  investor: {
    sheet: 'Investors', key: 'Investor_Name', prefix: null, label: 'Investors', scoped: false, nameOf: 'Investor_Name',
    required: ['Investor_Name'],
    enums: { Status: ['Active', 'Inactive'] },
    defaults: { Status: 'Active', Profit_Share_Percent: 0 },
    investorFields: []
  },
  user: {
    sheet: 'Users', key: 'User_ID', prefix: 'USR', label: 'Users', scoped: false, nameOf: 'Username',
    required: ['Username', 'Name', 'Role'],
    enums: { Role: ROLES, Status: ['Active', 'Inactive'] },
    defaults: { Status: 'Active', Allowed_Projects: 'ALL', Can_Add_Users: false, Profit_Share_Percent: 0 },
    investorFields: []
  },
  transaction: {
    sheet: 'Transactions', key: 'Txn_ID', prefix: 'TXN', label: 'Transactions', scoped: true, nameOf: 'Category',
    required: ['Date', 'Project_Or_Asset_ID', 'Type', 'Category', 'Amount'],
    enums: { Type: ['Income', 'Expense', 'Capital/Asset'], Settlement_Status: ['Settled', 'Pending'] },
    defaults: { Settlement_Status: 'Settled' },
    investorFields: ['Investor_Or_Paid_By']
  }
};

/* ------------------------------------------------------------- ACTION MAP */
var ACTIONS = {
  logout: handleLogout_,
  getDashboard: handleGetDashboard_,
  addProject: function (u, d) { return addEntity_(u, 'project', d); },
  updateProject: function (u, d) { return updateEntity_(u, 'project', d); },
  deleteProject: function (u, d) { return deleteEntity_(u, 'project', d); },
  addCattle: function (u, d) { return addEntity_(u, 'cattle', d); },
  updateCattle: function (u, d) { return updateEntity_(u, 'cattle', d); },
  deleteCattle: function (u, d) { return deleteEntity_(u, 'cattle', d); },
  addLand: function (u, d) { return addEntity_(u, 'land', d); },
  updateLand: function (u, d) { return updateEntity_(u, 'land', d); },
  deleteLand: function (u, d) { return deleteEntity_(u, 'land', d); },
  renewLandLease: handleRenewLease_,
  addInvestor: function (u, d) { return addEntity_(u, 'investor', d); },
  updateInvestor: function (u, d) { return updateEntity_(u, 'investor', d); },
  deleteInvestor: function (u, d) { return deleteEntity_(u, 'investor', d); },
  addUser: function (u, d) { return addEntity_(u, 'user', d); },
  updateUser: function (u, d) { return updateEntity_(u, 'user', d); },
  deleteUser: function (u, d) { return deleteEntity_(u, 'user', d); },
  addTransaction: function (u, d) { return addEntity_(u, 'transaction', d); },
  updateTransaction: function (u, d) { return updateEntity_(u, 'transaction', d); },
  deleteTransaction: function (u, d) { return deleteEntity_(u, 'transaction', d); },
  addCategory: handleAddCategory_,
  markNotificationsRead: handleMarkRead_,
  addChangelog: handleAddChangelog_
};
var READ_ONLY_ACTIONS = { getDashboard: 1, logout: 1 };

/* ================================================================ ENTRY ==== */
function doGet() {
  return json_({ status: 'success', message: 'Farm ERP API is running. Use POST.', time: new Date().toISOString() });
}

function doPost(e) {
  var lock = null;
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = String(req.action || '');
    var data = req.data || {};

    if (action === 'login') return json_(handleLogin_(data));

    var user = authenticate_(req.auth);
    var fn = ACTIONS[action];
    if (!fn) throw err_('UNKNOWN_ACTION', 'Unknown action: ' + action);

    if (!READ_ONLY_ACTIONS[action]) {
      lock = LockService.getScriptLock();
      lock.waitLock(30000);
    }
    var result = fn(user, data);
    if (!READ_ONLY_ACTIONS[action] && result && result.status === 'success') {
      // return fresh data in the same round trip so the client does not need a second request
      var fresh = findByKey_('Users', 'User_ID', user.User_ID) || user;
      result.dashboard = buildDashboard_(fresh).data;
    }
    return json_(result);
  } catch (ex) {
    return json_({
      status: 'error',
      code: ex.code || 'SERVER_ERROR',
      message: ex.message || String(ex),
      references: ex.references || undefined
    });
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (x) { /* ignore */ } }
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function err_(code, message, references) {
  var e = new Error(message);
  e.code = code;
  if (references) e.references = references;
  return e;
}

/* ============================================================ AUTH / RBAC == */
function handleLogin_(d) {
  var username = String(d.username || '').trim();
  var hash = String(d.passwordHash || '').trim().toLowerCase();
  if (!username || !hash) throw err_('BAD_REQUEST', 'Username and password are required.');

  var cache = CacheService.getScriptCache();
  var failKey = 'fail_' + username.toLowerCase();
  var fails = Number(cache.get(failKey) || 0);
  if (fails >= CONFIG.MAX_LOGIN_FAILS) throw err_('LOCKED', 'Too many failed attempts. Try again in a few minutes.');

  var u = readAll_('Users').filter(function (r) {
    return String(r.Username).toLowerCase() === username.toLowerCase() && r.Status === 'Active';
  })[0];

  if (!u || String(u.Password_Hash).trim().toLowerCase() !== hash) {
    cache.put(failKey, String(fails + 1), CONFIG.LOGIN_LOCK_SECONDS);
    throw err_('INVALID_CREDENTIALS', 'Invalid username or password.');
  }
  cache.remove(failKey);

  var token = Utilities.getUuid();
  cache.put('tok_' + token, u.Username, CONFIG.SESSION_TTL);
  log_(u.Username, 'ADD', 'Auth', u.User_ID, 'User logged in');
  return { status: 'success', user: publicUser_(u), token: token };
}

function handleLogout_(user) {
  return { status: 'success' };
}

function authenticate_(auth) {
  if (!auth || !auth.username || !auth.token) throw err_('AUTH', 'Not authenticated.');
  var cache = CacheService.getScriptCache();
  var owner = cache.get('tok_' + auth.token);
  if (!owner || String(owner).toLowerCase() !== String(auth.username).toLowerCase()) {
    throw err_('AUTH', 'Session expired. Please sign in again.');
  }
  var u = readAll_('Users').filter(function (r) {
    return String(r.Username).toLowerCase() === String(owner).toLowerCase() && r.Status === 'Active';
  })[0];
  if (!u) throw err_('AUTH', 'Account is inactive or removed.');
  return u;
}

function publicUser_(u) {
  var o = {};
  Object.keys(u).forEach(function (k) { if (k !== 'Password_Hash' && k !== '__row') o[k] = u[k]; });
  return o;
}

function isAll_(user) {
  return user.Role === 'Admin' || String(user.Allowed_Projects || '').trim().toUpperCase() === 'ALL';
}

function hasProjectAccess_(user, id) {
  if (isAll_(user)) return true;
  if (!id || id === 'GENERAL') return false;
  var list = String(user.Allowed_Projects || '').split(',').map(function (s) { return s.trim(); });
  return list.indexOf(String(id)) !== -1;
}

function isManager_(user) { return user.Role === 'Admin' || user.Role === 'ManagingPartner'; }

function assertCan_(user, entName, op, rec) {
  var role = user.Role;
  var ok = false;
  if (role === 'Admin') ok = true;
  else if (entName === 'user') ok = (op === 'add' && (user.Can_Add_Users === true));
  else if (role === 'ManagingPartner') ok = true;
  else if (role === 'Staff') {
    ok = entName === 'transaction' &&
      (op !== 'delete' || (rec && String(rec.Added_By).toLowerCase() === String(user.Username).toLowerCase()));
  }
  if (!ok) throw err_('FORBIDDEN', 'Your role (' + role + ') is not allowed to ' + op + ' ' + ENT[entName].label + '.');
}

/* ================================================================ SHEETS === */
/**
 * If your script is NOT bound to the Sheet (created at script.google.com), paste the
 * Sheet's ID here (the long string in its URL between /d/ and /edit).
 */
var SPREADSHEET_ID = '';

function ss_() {
  var id = SPREADSHEET_ID || PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  var book = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!book) {
    throw err_('NO_SPREADSHEET', 'No spreadsheet found. Open the Sheet, use Extensions > Apps Script there, or set SPREADSHEET_ID at the top of Code.gs.');
  }
  return book;
}

function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw err_('NO_SHEET', 'Sheet "' + name + '" not found. Run setupDatabase() first.');
  return sh;
}

function tz_() { return Session.getScriptTimeZone(); }

function norm_(header, v) {
  if (v instanceof Date) {
    return Utilities.formatDate(v, tz_(), header === 'Timestamp' ? 'yyyy-MM-dd HH:mm:ss' : 'yyyy-MM-dd');
  }
  if (BOOL_FIELDS[header]) return v === true || String(v).toUpperCase() === 'TRUE';
  if (TEXT_FIELDS[header]) return String(v);
  return v;
}

var MEMO_ = {};   // per-request cache (each doPost is a fresh execution)

function readAll_(name) {
  if (MEMO_[name]) return MEMO_[name];
  var sh = sheet_(name);
  var headers = SCHEMA[name];
  var last = sh.getLastRow();
  if (last < 2) { MEMO_[name] = []; return MEMO_[name]; }
  var vals = sh.getRange(2, 1, last - 1, headers.length).getValues();
  var out = [];
  for (var i = 0; i < vals.length; i++) {
    if (vals[i][0] === '' || vals[i][0] === null) continue;
    var o = { __row: i + 2 };
    for (var j = 0; j < headers.length; j++) o[headers[j]] = norm_(headers[j], vals[i][j]);
    out.push(o);
  }
  MEMO_[name] = out;
  return out;
}

function clean_(rows) {
  return rows.map(function (r) {
    var o = {};
    Object.keys(r).forEach(function (k) { if (k !== '__row' && k !== 'Password_Hash') o[k] = r[k]; });
    return o;
  });
}

function findByKey_(name, key, val) {
  var rows = readAll_(name);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][key]) === String(val)) return rows[i];
  }
  return null;
}

function parseDate_(s) {
  if (s instanceof Date) return s;
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function toCell_(header, v) {
  if (v === undefined || v === null || v === '') return '';
  if (DATE_FIELDS[header]) { var d = parseDate_(v); return d || ''; }
  if (NUMBER_FIELDS[header]) { var n = Number(v); return isNaN(n) ? 0 : n; }
  if (BOOL_FIELDS[header]) return v === true || String(v).toUpperCase() === 'TRUE';
  return v;
}

function insert_(name, rec) {
  var sh = sheet_(name);
  var headers = SCHEMA[name];
  var row = Math.max(sh.getLastRow() + 1, 2);
  var f = FORMULAS[name] || {};
  var values = headers.map(function (h) { return f[h] ? f[h](row) : toCell_(h, rec[h]); });
  sh.getRange(row, 1, 1, headers.length).setValues([values]);
  MEMO_ = {};
  return row;
}

function updateRow_(name, rowNum, changes, protectedCols) {
  MEMO_ = {};
  var sh = sheet_(name);
  var headers = SCHEMA[name];
  var f = FORMULAS[name] || {};
  headers.forEach(function (h, i) {
    if (f[h] || (protectedCols && protectedCols.indexOf(h) !== -1)) return;
    if (Object.prototype.hasOwnProperty.call(changes, h)) {
      sh.getRange(rowNum, i + 1).setValue(toCell_(h, changes[h]));
    }
  });
}

function nextId_(name, key, prefix) {
  var max = 0;
  readAll_(name).forEach(function (r) {
    var m = /(\d+)$/.exec(String(r[key]));
    if (m) max = Math.max(max, Number(m[1]));
  });
  var n = String(max + 1);
  while (n.length < 3) n = '0' + n;
  return prefix + '-' + n;
}

function pick_(sheetName, data) {
  var f = FORMULAS[sheetName] || {};
  var o = {};
  SCHEMA[sheetName].forEach(function (h) {
    if (!f[h] && Object.prototype.hasOwnProperty.call(data, h)) o[h] = data[h];
  });
  return o;
}

/* ================================================================ LOGGING === */
function log_(actor, action, module, recordId, summary, isRead) {
  try {
    insert_('Logs_Notifications', {
      Log_ID: 'LOG-' + Utilities.getUuid().substr(0, 8).toUpperCase(),
      Timestamp: new Date(),
      Actor_User: actor,
      Action_Type: action,
      Target_Module: module,
      Record_ID: recordId,
      Summary: summary,
      Is_Read: isRead === true
    });
  } catch (ex) { /* logging must never break the main flow */ }
}

/* ============================================================== VALIDATION == */
function investorNames_() {
  return readAll_('Investors').map(function (i) { return String(i.Investor_Name); });
}

function assertInvestor_(name, label) {
  if (name === undefined || name === null || name === '' || name === COMPANY) return;
  if (investorNames_().indexOf(String(name)) === -1) {
    throw err_('BAD_REFERENCE', label + ' "' + name + '" does not exist in Investors.');
  }
}

function moduleOfAsset_(id) {
  if (id === 'GENERAL') return 'General';
  var p = findByKey_('Projects_Batches', 'Project_ID', id);
  if (p) return p.Module_Type === 'Poultry' ? 'Poultry' : 'Crops/Field';
  if (findByKey_('Dairy_Cattle', 'Cattle_ID', id)) return 'Dairy/Cow';
  if (findByKey_('Land_Fields', 'Field_ID', id)) return 'Crops/Field';
  return null;
}

function validate_(entName, rec, isNew) {
  var ent = ENT[entName];
  var i;
  if (isNew) {
    Object.keys(ent.defaults).forEach(function (k) {
      if (rec[k] === undefined || rec[k] === null || rec[k] === '') rec[k] = ent.defaults[k];
    });
  }
  for (i = 0; i < ent.required.length; i++) {
    var k = ent.required[i];
    if ((isNew || Object.prototype.hasOwnProperty.call(rec, k)) && (rec[k] === undefined || rec[k] === null || String(rec[k]).trim() === '')) {
      throw err_('VALIDATION', k.replace(/_/g, ' ') + ' is required.');
    }
  }
  Object.keys(ent.enums).forEach(function (k) {
    if (rec[k] !== undefined && rec[k] !== '' && ent.enums[k].indexOf(rec[k]) === -1) {
      throw err_('VALIDATION', 'Invalid ' + k.replace(/_/g, ' ') + ': ' + rec[k]);
    }
  });
  ent.investorFields.forEach(function (f) { assertInvestor_(rec[f], f.replace(/_/g, ' ')); });
  ['Purchase_Price', 'Capital_Or_Rent_Amount', 'Initial_Count_Or_Area', 'Area_Decimal', 'Amount'].forEach(function (f) {
    if (rec[f] !== undefined && rec[f] !== '' && (isNaN(Number(rec[f])) || Number(rec[f]) < 0)) {
      throw err_('VALIDATION', f.replace(/_/g, ' ') + ' must be a non-negative number.');
    }
  });
  if (rec.Profit_Share_Percent !== undefined && rec.Profit_Share_Percent !== '') {
    var pp = Number(rec.Profit_Share_Percent);
    if (isNaN(pp) || pp < 0 || pp > 100) throw err_('VALIDATION', 'Profit share must be between 0 and 100.');
  }

  if (entName === 'land') {
    if (rec.Ownership_Type === 'Purchased') { rec.Rent_Cycle = 'N/A'; rec.Next_Payment_Date = ''; }
    if (rec.Rent_Cycle && rec.Rent_Cycle !== 'N/A' && !rec.Next_Payment_Date && rec.Contract_Start_Date) {
      rec.Next_Payment_Date = fmtDate_(addMonths_(parseDate_(rec.Contract_Start_Date), rec.Rent_Cycle === 'Yearly' ? 12 : 4));
    }
  }
  if (entName === 'transaction') {
    if (!parseDate_(rec.Date)) throw err_('VALIDATION', 'A valid date (yyyy-mm-dd) is required.');
    if (!(Number(rec.Amount) > 0)) throw err_('VALIDATION', 'Amount must be greater than zero.');
    var mod = moduleOfAsset_(rec.Project_Or_Asset_ID);
    if (!mod) throw err_('BAD_REFERENCE', 'Project/Asset "' + rec.Project_Or_Asset_ID + '" does not exist.');
    rec.Module = mod;
  }
  if (entName === 'user') {
    if (rec.Username && /\s/.test(rec.Username)) throw err_('VALIDATION', 'Username cannot contain spaces.');
    if (rec.Allowed_Projects !== undefined && rec.Allowed_Projects !== 'ALL') {
      var known = {};
      readAll_('Projects_Batches').forEach(function (r) { known[r.Project_ID] = 1; });
      readAll_('Dairy_Cattle').forEach(function (r) { known[r.Cattle_ID] = 1; });
      readAll_('Land_Fields').forEach(function (r) { known[r.Field_ID] = 1; });
      String(rec.Allowed_Projects).split(',').forEach(function (id) {
        id = id.trim();
        if (id && !known[id]) throw err_('BAD_REFERENCE', 'Unknown project/asset in Allowed_Projects: ' + id);
      });
    }
  }
}

/* ===================================================== GENERIC CRUD ======== */
function addEntity_(user, entName, data) {
  var ent = ENT[entName];
  assertCan_(user, entName, 'add');
  var rec = pick_(ent.sheet, data);

  if (entName === 'user') {
    if (user.Role !== 'Admin' && rec.Role === 'Admin') throw err_('FORBIDDEN', 'Only an Admin can create Admin accounts.');
    if (!data.passwordHash) throw err_('VALIDATION', 'Password is required.');
    rec.Password_Hash = String(data.passwordHash).toLowerCase();
    if (user.Role !== 'Admin') rec.Can_Add_Users = false;
    var dup = readAll_('Users').some(function (u) { return String(u.Username).toLowerCase() === String(rec.Username).toLowerCase(); });
    if (dup) throw err_('DUPLICATE', 'Username "' + rec.Username + '" already exists.');
  }
  validate_(entName, rec, true);

  if (entName === 'investor') {
    if (findByKey_('Investors', 'Investor_Name', rec.Investor_Name)) throw err_('DUPLICATE', 'Investor "' + rec.Investor_Name + '" already exists.');
    if (String(rec.Investor_Name).toLowerCase() === COMPANY.toLowerCase()) throw err_('VALIDATION', '"Company" is a reserved name.');
  }
  if (ent.scoped && entName !== 'transaction' && !isManager_(user)) throw err_('FORBIDDEN', 'Not allowed.');

  if (entName === 'transaction') {
    if (!hasProjectAccess_(user, rec.Project_Or_Asset_ID)) throw err_('FORBIDDEN', 'You do not have access to ' + rec.Project_Or_Asset_ID + '.');
    rec.Added_By = user.Username;
    if (data.imageBase64) rec.Image_URL = saveImage_(data.imageBase64, data.imageName);
  }

  if (ent.prefix) rec[ent.key] = nextId_(ent.sheet, ent.key, ent.prefix);
  insert_(ent.sheet, rec);
  var id = rec[ent.key];

  // Ledger automation
  if (entName === 'cattle' && Number(rec.Purchase_Price) > 0) {
    addLedger_(user, { Date: rec.Purchase_Date || todayStr_(), Project_Or_Asset_ID: id, Type: 'Capital/Asset', Category: 'Cattle Purchase',
      Amount: rec.Purchase_Price, Investor_Or_Paid_By: rec.Funded_By_Investor || COMPANY, Note: 'Initial purchase: ' + rec.Tag_Or_Name });
  }
  if (entName === 'land' && Number(rec.Capital_Or_Rent_Amount) > 0) {
    var leased = rec.Ownership_Type === 'Leased/Rented';
    addLedger_(user, { Date: rec.Contract_Start_Date || todayStr_(), Project_Or_Asset_ID: id,
      Type: leased ? 'Expense' : 'Capital/Asset',
      Category: leased ? 'Land Rent' : (rec.Ownership_Type === 'Mortgaged' ? 'Land Mortgage' : 'Land Purchase'),
      Amount: rec.Capital_Or_Rent_Amount, Investor_Or_Paid_By: rec.Funded_By_Investor || COMPANY,
      Note: 'Initial ' + rec.Ownership_Type + ': ' + rec.Field_Name });
  }

  // Scoped managers with a restricted list automatically get the new asset
  if (ent.scoped && entName !== 'transaction' && !isAll_(user)) {
    var row = findByKey_('Users', 'User_ID', user.User_ID);
    var list = String(row.Allowed_Projects || '').trim();
    updateRow_('Users', row.__row, { Allowed_Projects: list ? list + ',' + id : id });
  }

  log_(user.Username, 'ADD', ent.label, id, 'Added ' + ent.label + ' record "' + (rec[ent.nameOf] || id) + '"');
  return { status: 'success', id: id, message: 'Saved successfully.' };
}

function updateEntity_(user, entName, data) {
  var ent = ENT[entName];
  var id = data[ent.key];
  if (!id) throw err_('VALIDATION', ent.key + ' is required.');
  var existing = findByKey_(ent.sheet, ent.key, id);
  if (!existing) throw err_('NOT_FOUND', ent.label + ' record "' + id + '" not found.');

  if (entName === 'user') {
    if (user.Role !== 'Admin') throw err_('FORBIDDEN', 'Only an Admin can edit users.');
  } else {
    assertCan_(user, entName, 'edit', existing);
  }
  if (ent.scoped) {
    var scopeId = entName === 'transaction' ? existing.Project_Or_Asset_ID : id;
    if (!hasProjectAccess_(user, scopeId)) throw err_('FORBIDDEN', 'You do not have access to this record.');
    if (user.Role === 'Staff' && String(existing.Added_By).toLowerCase() !== String(user.Username).toLowerCase()) {
      throw err_('FORBIDDEN', 'Staff can only edit transactions they added.');
    }
  }

  var changes = pick_(ent.sheet, data);
  delete changes[ent.key];
  if (entName === 'investor') delete changes.Investor_Name; // name is the foreign key; immutable
  if (entName === 'user') {
    delete changes.Username;
    if (data.passwordHash) changes.Password_Hash = String(data.passwordHash).toLowerCase();
    var newRole = changes.Role || existing.Role;
    var newStatus = changes.Status || existing.Status;
    if (existing.Role === 'Admin' && (newRole !== 'Admin' || newStatus !== 'Active') && activeAdmins_() <= 1) {
      throw err_('VALIDATION', 'At least one active Admin must remain.');
    }
    if (String(existing.User_ID) === String(user.User_ID) && newStatus !== 'Active') throw err_('VALIDATION', 'You cannot deactivate your own account.');
  }
  if (entName === 'transaction') {
    changes.Project_Or_Asset_ID = changes.Project_Or_Asset_ID || existing.Project_Or_Asset_ID;
    if (!hasProjectAccess_(user, changes.Project_Or_Asset_ID)) throw err_('FORBIDDEN', 'You do not have access to ' + changes.Project_Or_Asset_ID + '.');
    ['Date', 'Type', 'Category', 'Amount'].forEach(function (k) { if (changes[k] === undefined) changes[k] = existing[k]; });
    delete changes.Added_By;
    if (data.imageBase64) changes.Image_URL = saveImage_(data.imageBase64, data.imageName);
  }

  var merged = {};
  Object.keys(existing).forEach(function (k) { merged[k] = existing[k]; });
  Object.keys(changes).forEach(function (k) { merged[k] = changes[k]; });
  validate_(entName, merged, false);
  if (entName === 'transaction') changes.Module = merged.Module;
  if (entName === 'land') {
    changes.Rent_Cycle = merged.Rent_Cycle;
    changes.Next_Payment_Date = merged.Next_Payment_Date;
  }

  updateRow_(ent.sheet, existing.__row, changes, [ent.key]);
  log_(user.Username, 'EDIT', ent.label, id, 'Edited ' + ent.label + ' record "' + (merged[ent.nameOf] || id) + '"');
  return { status: 'success', id: id, message: 'Updated successfully.' };
}

function deleteEntity_(user, entName, data) {
  var ent = ENT[entName];
  var id = data[ent.key] || data.id;
  if (!id) throw err_('VALIDATION', ent.key + ' is required.');
  var existing = findByKey_(ent.sheet, ent.key, id);
  if (!existing) throw err_('NOT_FOUND', ent.label + ' record "' + id + '" not found.');

  if (entName === 'user') {
    if (user.Role !== 'Admin') throw err_('FORBIDDEN', 'Only an Admin can delete users.');
    if (String(existing.User_ID) === String(user.User_ID)) throw err_('VALIDATION', 'You cannot delete your own account.');
    if (existing.Role === 'Admin' && existing.Status === 'Active' && activeAdmins_() <= 1) throw err_('VALIDATION', 'At least one active Admin must remain.');
  } else {
    assertCan_(user, entName, 'delete', existing);
  }
  if (ent.scoped) {
    var scopeId = entName === 'transaction' ? existing.Project_Or_Asset_ID : id;
    if (!hasProjectAccess_(user, scopeId)) throw err_('FORBIDDEN', 'You do not have access to this record.');
  }

  var refs = findReferences_(entName, existing);
  if (refs.length) {
    throw err_('IN_USE',
      'Cannot delete "' + (existing[ent.nameOf] || id) + '": it is referenced by ' + refs.length +
      ' record(s). Delete or reassign those first.', refs);
  }

  sheet_(ent.sheet).deleteRow(existing.__row);
  MEMO_ = {};
  log_(user.Username, 'DELETE', ent.label, id, 'Deleted ' + ent.label + ' record "' + (existing[ent.nameOf] || id) + '"');
  return { status: 'success', id: id, message: 'Deleted successfully.' };
}

function activeAdmins_() {
  return readAll_('Users').filter(function (u) { return u.Role === 'Admin' && u.Status === 'Active'; }).length;
}

/* ================================================ REFERENTIAL INTEGRITY ===== */
function refsIn_(sheetName, field, value, idKey, labelFn, extraFilter) {
  var out = [];
  readAll_(sheetName).forEach(function (r) {
    if (String(r[field]) === String(value) && (!extraFilter || extraFilter(r))) {
      out.push({ sheet: sheetName, field: field, id: String(r[idKey]), label: labelFn(r) });
    }
  });
  return out;
}

function txnLabel_(t) { return t.Date + ' | ' + t.Type + ' | ' + t.Category + ' | ' + t.Amount; }

function findReferences_(entName, rec) {
  var refs = [];
  var concat = function (a) { refs = refs.concat(a); };
  if (entName === 'project') {
    concat(refsIn_('Transactions', 'Project_Or_Asset_ID', rec.Project_ID, 'Txn_ID', txnLabel_));
  } else if (entName === 'cattle') {
    concat(refsIn_('Transactions', 'Project_Or_Asset_ID', rec.Cattle_ID, 'Txn_ID', txnLabel_));
  } else if (entName === 'land') {
    concat(refsIn_('Transactions', 'Project_Or_Asset_ID', rec.Field_ID, 'Txn_ID', txnLabel_));
  } else if (entName === 'investor') {
    var n = rec.Investor_Name;
    concat(refsIn_('Transactions', 'Investor_Or_Paid_By', n, 'Txn_ID', txnLabel_));
    concat(refsIn_('Projects_Batches', 'Assigned_Investor', n, 'Project_ID', function (p) { return 'Batch: ' + p.Project_Name; }));
    concat(refsIn_('Dairy_Cattle', 'Funded_By_Investor', n, 'Cattle_ID', function (c) { return 'Cattle: ' + c.Tag_Or_Name; }));
    concat(refsIn_('Land_Fields', 'Funded_By_Investor', n, 'Field_ID', function (l) { return 'Land: ' + l.Field_Name; }));
    concat(refsIn_('Users', 'Name', n, 'User_ID', function (u) { return 'User login: ' + u.Username; }, function (u) { return u.Role === 'Investor'; }));
  } else if (entName === 'user') {
    concat(refsIn_('Transactions', 'Added_By', rec.Username, 'Txn_ID', txnLabel_));
  }
  return refs;
}

/* ================================================================ LEDGER ==== */
function addLedger_(user, t) {
  var rec = {
    Txn_ID: nextId_('Transactions', 'Txn_ID', 'TXN'),
    Date: t.Date, Project_Or_Asset_ID: t.Project_Or_Asset_ID,
    Module: moduleOfAsset_(t.Project_Or_Asset_ID) || 'General',
    Type: t.Type, Category: t.Category, Amount: t.Amount,
    Investor_Or_Paid_By: t.Investor_Or_Paid_By || COMPANY,
    Settlement_Status: t.Settlement_Status || 'Settled',
    Image_URL: '', Added_By: user.Username, Note: t.Note || ''
  };
  insert_('Transactions', rec);
  log_(user.Username, 'ADD', 'Transactions', rec.Txn_ID, 'Auto ledger entry: ' + t.Category + ' ' + t.Amount + ' (' + t.Project_Or_Asset_ID + ')');
  return rec.Txn_ID;
}

function addMonths_(d, n) {
  var y = d.getFullYear(), m = d.getMonth() + n, day = d.getDate();
  var target = new Date(y, m, 1);
  var lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(day, lastDay));
}

function fmtDate_(d) { return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); }
function todayStr_() { return fmtDate_(new Date()); }

function handleRenewLease_(user, d) {
  assertCan_(user, 'land', 'edit');
  var land = findByKey_('Land_Fields', 'Field_ID', d.Field_ID);
  if (!land) throw err_('NOT_FOUND', 'Land record not found.');
  if (!hasProjectAccess_(user, land.Field_ID)) throw err_('FORBIDDEN', 'You do not have access to this record.');
  if (land.Rent_Cycle !== 'Seasonal' && land.Rent_Cycle !== 'Yearly') throw err_('VALIDATION', 'This land has no rent cycle to renew.');

  var amount = Number(d.Amount !== undefined && d.Amount !== '' ? d.Amount : land.Capital_Or_Rent_Amount);
  if (!(amount > 0)) throw err_('VALIDATION', 'Rent amount must be greater than zero.');
  var paidBy = d.Investor_Or_Paid_By || land.Funded_By_Investor || COMPANY;
  assertInvestor_(paidBy, 'Paid by');

  var base = parseDate_(land.Next_Payment_Date) || parseDate_(land.Contract_Start_Date) || new Date();
  var next = addMonths_(base, land.Rent_Cycle === 'Yearly' ? 12 : 4);

  addLedger_(user, { Date: d.Date || todayStr_(), Project_Or_Asset_ID: land.Field_ID, Type: 'Expense', Category: 'Land Rent',
    Amount: amount, Investor_Or_Paid_By: paidBy, Note: 'Lease renewal (' + land.Rent_Cycle + ') for ' + land.Field_Name });
  updateRow_('Land_Fields', land.__row, { Next_Payment_Date: fmtDate_(next) });

  // Mark outstanding alerts for this field as read
  var sh = sheet_('Logs_Notifications');
  var col = SCHEMA.Logs_Notifications.indexOf('Is_Read') + 1;
  readAll_('Logs_Notifications').forEach(function (l) {
    if (l.Action_Type === 'PAYMENT_DUE' && l.Record_ID === land.Field_ID && !l.Is_Read) sh.getRange(l.__row, col).setValue(true);
  });
  MEMO_ = {};

  log_(user.Username, 'EDIT', 'Land', land.Field_ID, 'Lease renewed; next payment ' + fmtDate_(next));
  return { status: 'success', id: land.Field_ID, nextPaymentDate: fmtDate_(next), message: 'Lease renewed. Next payment: ' + fmtDate_(next) };
}

/* ================================================================ ALERTS ==== */
/** Creates PAYMENT_DUE notifications (max one per land record per day). */
function checkAndGenerateLeaseAlerts() {
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var todayKey = fmtDate_(today);
  var logs = readAll_('Logs_Notifications');
  var created = 0;
  readAll_('Land_Fields').forEach(function (l) {
    if (l.Status !== 'Active' || (l.Rent_Cycle !== 'Seasonal' && l.Rent_Cycle !== 'Yearly')) return;
    var due = parseDate_(l.Next_Payment_Date);
    if (!due) return;
    var days = Math.round((due.getTime() - today.getTime()) / 86400000);
    if (days > CONFIG.LEASE_ALERT_DAYS) return;
    var already = logs.some(function (g) {
      return g.Action_Type === 'PAYMENT_DUE' && g.Record_ID === l.Field_ID && String(g.Timestamp).substr(0, 10) === todayKey;
    });
    if (already) return;
    var msg = days < 0 ? 'OVERDUE by ' + Math.abs(days) + ' day(s)' : (days === 0 ? 'due TODAY' : 'due in ' + days + ' day(s)');
    log_('SYSTEM', 'PAYMENT_DUE', 'Land', l.Field_ID, 'Lease payment for ' + l.Field_Name + ' is ' + msg + ' (' + l.Next_Payment_Date + ')', false);
    created++;
  });
  return created;
}

/* ============================================================== DASHBOARD === */
function handleGetDashboard_(user) {
  // Admin dashboard load triggers lease alerts, throttled to once per 10 minutes (it scans Land + Logs).
  if (user.Role === 'Admin') {
    var cache = CacheService.getScriptCache();
    if (!cache.get('alerts_ran')) {
      var lock = LockService.getScriptLock();
      lock.waitLock(30000);
      try { checkAndGenerateLeaseAlerts(); } finally { lock.releaseLock(); }
      cache.put('alerts_ran', '1', 600);
    }
  }
  return buildDashboard_(user);
}

function buildDashboard_(user) {
  var manager = isManager_(user);

  var projects = readAll_('Projects_Batches').filter(function (r) { return hasProjectAccess_(user, r.Project_ID); });
  var cattle = readAll_('Dairy_Cattle').filter(function (r) { return hasProjectAccess_(user, r.Cattle_ID); });
  var land = readAll_('Land_Fields').filter(function (r) { return hasProjectAccess_(user, r.Field_ID); });
  var txns = readAll_('Transactions').filter(function (r) { return hasProjectAccess_(user, r.Project_Or_Asset_ID); });

  var investors = readAll_('Investors');
  if (user.Role === 'Investor') {
    investors = investors.filter(function (i) { return String(i.Investor_Name) === String(user.Name); });
  } else if (user.Role === 'Staff') {
    investors = investors.map(function (i) { return { Investor_Name: i.Investor_Name, Status: i.Status }; });
  }

  var users = [];
  if (user.Role === 'Admin') users = readAll_('Users');
  else if (user.Can_Add_Users) users = readAll_('Users').filter(function (u) { return u.Role !== 'Admin'; });

  var logs = [];
  if (user.Role === 'Admin') {
    logs = readAll_('Logs_Notifications');
  } else if (manager) {
    logs = readAll_('Logs_Notifications').filter(function (l) { return l.Action_Type === 'PAYMENT_DUE' && hasProjectAccess_(user, l.Record_ID); });
  }
  logs = logs.slice(-CONFIG.LOG_LIMIT).reverse();

  var changelog = readAll_('System_Changelog').slice().reverse();

  return {
    status: 'success',
    data: {
      projects: clean_(projects), cattle: clean_(cattle), land: clean_(land), investors: clean_(investors),
      transactions: clean_(txns), categories: clean_(readAll_('Categories')), users: clean_(users),
      logs: clean_(logs), changelog: clean_(changelog)
    }
  };
}

function handleMarkRead_(user, d) {
  if (!isManager_(user)) throw err_('FORBIDDEN', 'Not allowed.');
  var ids = d.ids && d.ids.length ? d.ids : null;
  var sh = sheet_('Logs_Notifications');
  var col = SCHEMA.Logs_Notifications.indexOf('Is_Read') + 1;
  var n = 0;
  readAll_('Logs_Notifications').forEach(function (l) {
    if (l.Action_Type !== 'PAYMENT_DUE' || l.Is_Read) return;
    if (!hasProjectAccess_(user, l.Record_ID)) return;
    if (ids && ids.indexOf(l.Log_ID) === -1) return;
    sh.getRange(l.__row, col).setValue(true);
    n++;
  });
  MEMO_ = {};
  return { status: 'success', message: n + ' notification(s) marked as read.' };
}

function handleAddCategory_(user, d) {
  if (!isManager_(user)) throw err_('FORBIDDEN', 'Not allowed.');
  var name = String(d.Category_Name || '').trim();
  if (!name) throw err_('VALIDATION', 'Category name is required.');
  if (['Poultry', 'Dairy/Cow', 'Crops/Field', 'General'].indexOf(d.Module) === -1) throw err_('VALIDATION', 'Invalid module.');
  if (['Income', 'Expense', 'Capital/Asset'].indexOf(d.Type) === -1) throw err_('VALIDATION', 'Invalid type.');
  var dup = readAll_('Categories').some(function (c) {
    return c.Category_Name.toLowerCase() === name.toLowerCase() && c.Module === d.Module && c.Type === d.Type;
  });
  if (dup) throw err_('DUPLICATE', 'That category already exists.');
  insert_('Categories', { Category_Name: name, Module: d.Module, Type: d.Type });
  log_(user.Username, 'ADD', 'Categories', name, 'Added category "' + name + '" (' + d.Module + '/' + d.Type + ')');
  return { status: 'success', message: 'Category added.' };
}

function handleAddChangelog_(user, d) {
  if (user.Role !== 'Admin') throw err_('FORBIDDEN', 'Only an Admin can log releases.');
  if (!d.Version || !d.Change_Summary) throw err_('VALIDATION', 'Version and change summary are required.');
  if (['Major', 'Minor', 'Basic/Patch'].indexOf(d.Update_Type) === -1) throw err_('VALIDATION', 'Invalid update type.');
  insert_('System_Changelog', {
    Version: String(d.Version), Update_Type: d.Update_Type, Date: d.Date || todayStr_(),
    Module_Affected: d.Module_Affected || 'System', Change_Summary: d.Change_Summary, Updated_By: user.Name
  });
  log_(user.Username, 'ADD', 'Changelog', String(d.Version), 'Released version ' + d.Version);
  return { status: 'success', message: 'Release logged.' };
}

/* ============================================================ IMAGE UPLOAD == */
function saveImage_(dataUrl, fileName) {
  var m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(String(dataUrl));
  if (!m) throw err_('VALIDATION', 'Invalid image data.');
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > CONFIG.MAX_IMAGE_BYTES) throw err_('VALIDATION', 'Image is too large (max 6 MB).');
  var ext = m[1].split('/')[1].replace('jpeg', 'jpg');
  var safe = String(fileName || 'receipt').replace(/[^A-Za-z0-9._-]/g, '_').replace(/\.[A-Za-z0-9]+$/, '');
  var blob = Utilities.newBlob(bytes, m[1], 'RCPT_' + Date.now() + '_' + safe + '.' + ext);
  var file = getImageFolder_().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

function getImageFolder_() {
  var it = DriveApp.getFoldersByName(CONFIG.IMAGE_FOLDER);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(CONFIG.IMAGE_FOLDER);
  try { folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* domain policy */ }
  return folder;
}

/* ============================================================== SETUP ======= */
/**
 * Run ONCE from the Apps Script editor. Creates every tab with headers, seeds
 * categories, the first changelog entry and a default admin account:
 *     username: admin      password: admin123     (CHANGE IT AFTER FIRST LOGIN)
 * Safe to re-run: existing tabs/data are preserved.
 * Every step is written to View > Executions / the Execution log, including any error.
 */
function setupDatabase() {
  var step = 'start';
  try {
    Logger.log('[setup] START ' + new Date().toISOString());

    step = 'open spreadsheet';
    var ss = ss_();
    Logger.log('[setup] Spreadsheet: "' + ss.getName() + '"  ' + ss.getUrl());
    Logger.log('[setup] Existing tabs: ' + ss.getSheets().map(function (x) { return x.getName(); }).join(', '));

    Object.keys(SCHEMA).forEach(function (name) {
      step = 'create tab ' + name;
      var sh = ss.getSheetByName(name);
      var created = false;
      if (!sh) { sh = ss.insertSheet(name); created = true; }
      var headers = SCHEMA[name];
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, headers.length).setValues([headers])
          .setFontWeight('bold').setBackground('#111827').setFontColor('#ffffff');
        sh.setFrozenRows(1);
      }
      if (sh.getMaxColumns() < headers.length) sh.insertColumnsAfter(sh.getMaxColumns(), headers.length - sh.getMaxColumns());
      Logger.log('[setup] Tab "' + name + '": ' + (created ? 'CREATED' : 'already existed') + ' (' + headers.length + ' columns)');
    });

    step = 'remove empty default Sheet1';
    var def = ss.getSheetByName('Sheet1');
    if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) { ss.deleteSheet(def); Logger.log('[setup] Removed empty Sheet1'); }

    step = 'format columns';
    sheet_('System_Changelog').getRange('A:A').setNumberFormat('@');
    sheet_('Logs_Notifications').getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm:ss');

    step = 'seed admin user';
    if (readAll_('Users').length === 0) {
      insert_('Users', {
        User_ID: 'USR-001', Username: 'admin', Name: 'System Admin', Role: 'Admin',
        Password_Hash: '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9',
        Allowed_Projects: 'ALL', Can_Add_Users: true, Status: 'Active', Profit_Share_Percent: 0
      });
      Logger.log('[setup] Seeded admin user (admin / admin123)');
    } else {
      Logger.log('[setup] Users already has rows, skipped admin seed');
    }

    step = 'seed categories';
    if (readAll_('Categories').length === 0) {
      var cats = [
        ['Chick Purchase', 'Poultry', 'Expense'], ['Feed', 'Poultry', 'Expense'], ['Medicine & Vaccine', 'Poultry', 'Expense'],
        ['Labour', 'Poultry', 'Expense'], ['Electricity & Fuel', 'Poultry', 'Expense'], ['Bird Sales', 'Poultry', 'Income'],
        ['Manure Sales', 'Poultry', 'Income'], ['Shed & Equipment', 'Poultry', 'Capital/Asset'],
        ['Cattle Purchase', 'Dairy/Cow', 'Capital/Asset'], ['Fodder', 'Dairy/Cow', 'Expense'], ['Cattle Feed', 'Dairy/Cow', 'Expense'],
        ['Veterinary', 'Dairy/Cow', 'Expense'], ['Labour', 'Dairy/Cow', 'Expense'], ['Milk Sales', 'Dairy/Cow', 'Income'],
        ['Cattle Sales', 'Dairy/Cow', 'Income'], ['Dairy Equipment', 'Dairy/Cow', 'Capital/Asset'],
        ['Seeds', 'Crops/Field', 'Expense'], ['Fertilizer', 'Crops/Field', 'Expense'], ['Pesticide', 'Crops/Field', 'Expense'],
        ['Irrigation', 'Crops/Field', 'Expense'], ['Labour', 'Crops/Field', 'Expense'], ['Land Rent', 'Crops/Field', 'Expense'],
        ['Harvest Sales', 'Crops/Field', 'Income'], ['Land Purchase', 'Crops/Field', 'Capital/Asset'],
        ['Land Mortgage', 'Crops/Field', 'Capital/Asset'], ['Farm Machinery', 'Crops/Field', 'Capital/Asset'],
        ['Transport', 'General', 'Expense'], ['Utilities', 'General', 'Expense'], ['Salaries', 'General', 'Expense'],
        ['Repairs & Maintenance', 'General', 'Expense'], ['Miscellaneous', 'General', 'Expense'], ['Other Income', 'General', 'Income'],
        ['Investor Withdrawal', 'General', 'Expense'], ['Capital Contribution', 'General', 'Capital/Asset']
      ];
      cats.forEach(function (c) { insert_('Categories', { Category_Name: c[0], Module: c[1], Type: c[2] }); });
      Logger.log('[setup] Seeded ' + cats.length + ' categories');
    } else {
      Logger.log('[setup] Categories already has rows, skipped seed');
    }

    step = 'seed changelog';
    if (readAll_('System_Changelog').length === 0) {
      insert_('System_Changelog', {
        Version: '1.0.0', Update_Type: 'Major', Date: todayStr_(), Module_Affected: 'System',
        Change_Summary: 'Initial release of the Multi-Project Farm ERP.', Updated_By: 'System Admin'
      });
      Logger.log('[setup] Seeded changelog 1.0.0');
    }

    SpreadsheetApp.flush();
    Logger.log('[setup] DONE. Tabs now: ' + ss.getSheets().map(function (x) { return x.getName(); }).join(', '));
    Logger.log('[setup] Default login -> admin / admin123 (change it immediately).');
  } catch (ex) {
    Logger.log('[setup] FAILED at step: ' + step);
    Logger.log('[setup] Error: ' + (ex && ex.message ? ex.message : ex));
    if (ex && ex.stack) Logger.log('[setup] Stack: ' + ex.stack);
    throw ex; // also shows red in the Executions page
  }
}

/** Run this if setupDatabase() seems to do nothing: prints what the script can see. */
function diagnose() {
  Logger.log('Script timezone: ' + Session.getScriptTimeZone());
  Logger.log('Running as: ' + Session.getEffectiveUser().getEmail());
  Logger.log('SPREADSHEET_ID constant: "' + SPREADSHEET_ID + '"');
  Logger.log('SPREADSHEET_ID property: "' + PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') + '"');
  var active = null;
  try { active = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { Logger.log('getActiveSpreadsheet error: ' + e.message); }
  Logger.log('Bound (active) spreadsheet: ' + (active ? active.getName() + ' ' + active.getUrl() : 'NONE - script is not attached to a Sheet'));
  try {
    var ss = ss_();
    Logger.log('ss_() resolves to: ' + ss.getName() + ' ' + ss.getUrl());
    Logger.log('Tabs: ' + ss.getSheets().map(function (x) { return x.getName(); }).join(', '));
  } catch (e) {
    Logger.log('ss_() FAILED: ' + e.message);
  }
}

/** Optional: add a daily time-driven trigger that creates lease alerts even if no Admin logs in. */
function installDailyAlertTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'checkAndGenerateLeaseAlerts') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('checkAndGenerateLeaseAlerts').timeBased().everyDays(1).atHour(6).create();
}
