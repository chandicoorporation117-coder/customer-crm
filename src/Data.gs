/**
 * Customer CRM — reading and writing the Google Sheet.
 * Every api* function is called from the phone app (google.script.run).
 */

function ss_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) { props.setProperty('SPREADSHEET_ID', active.getId()); return active; }
  throw new Error('The CRM sheet is not set up yet. Open the sheet and run 📇 CRM → Set up.');
}

function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('The "' + name + '" sheet is missing. Run 📇 CRM → Set up.');
  return sh;
}

/** Reads a sheet into objects using the header row, so columns can be moved around. */
function readTable_(name, cols) {
  var sh = sheet_(name);
  var lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  var headers = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return normKey_(h); }) : [];
  var index = {};
  cols.forEach(function (c) { index[c[1]] = headers.indexOf(normKey_(c[0])); });
  var missing = cols.filter(function (c) { return index[c[1]] < 0; }).map(function (c) { return c[0]; });
  if (missing.length) throw new Error('The "' + name + '" sheet is missing: ' + missing.join(', ') + '. Run 📇 CRM → Set up.');
  var values = lastRow > 1 ? sh.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];
  var rows = [];
  values.forEach(function (r, i) {
    var o = { _row: i + 2 };
    cols.forEach(function (c) { o[c[1]] = r[index[c[1]]]; });
    rows.push(o);
  });
  return { sheet: sh, index: index, rows: rows, width: lastCol };
}

function settings_() {
  var sh = sheet_(CRM.SHEETS.SETTINGS);
  var v = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues() : [];
  var m = {};
  v.forEach(function (r) { m[normKey_(r[0])] = String(r[1]).trim(); });
  return {
    businessName: m['business name'] || 'Your Business',
    currency: m['currency'] || 'Rs',
    countryCode: (m['country code'] || '92').replace(/\D/g, '') || '92',
    sources: parseTags_(m['sources']),
    tags: parseTags_(m['tags'])
  };
}

function iso_(v) { var d = toDate_(v); return d ? d.toISOString() : ''; }

/** Stops formulas being typed in through the app (=, +, -, @ at the start). */
function safeText_(v) {
  var s = String(v == null ? '' : v).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function userEmail_() {
  try { return Session.getActiveUser().getEmail() || ''; } catch (e) { return ''; }
}

function forClient_(c, settings) {
  var wa = normPhone_(c.whatsapp || c.phone, settings.countryCode);
  return {
    id: String(c.id), name: String(c.name || ''), phone: String(c.phone || ''), whatsapp: String(c.whatsapp || ''),
    waNumber: wa, email: String(c.email || ''), area: String(c.area || ''), tags: String(c.tags || ''),
    source: String(c.source || ''), firstVisit: iso_(c.firstVisit), lastContact: iso_(c.lastContact),
    totalSpent: Number(c.totalSpent) || 0, visits: Number(c.visits) || 0, notes: String(c.notes || '')
  };
}

function messages_() {
  return readTable_(CRM.SHEETS.MESSAGES, CRM.MESSAGE_COLS).rows
    .filter(function (m) { return String(m.name).trim() && String(m.text).trim(); })
    .map(function (m) { return { name: String(m.name).trim(), text: String(m.text) }; });
}

// ---------------------------------------------------------------- api for the app

function apiBootstrap() {
  var settings = settings_();
  var customers = readTable_(CRM.SHEETS.CUSTOMERS, CRM.CUSTOMER_COLS).rows.filter(function (c) { return String(c.id).trim(); });
  var activity = readTable_(CRM.SHEETS.ACTIVITY, CRM.ACTIVITY_COLS).rows;
  var recent = activity.slice().sort(function (a, b) { return (toDate_(b.date) || 0) - (toDate_(a.date) || 0); })
    .slice(0, 8).map(activityForClient_);
  return {
    settings: settings,
    messages: messages_(),
    customers: customers.map(function (c) { return forClient_(c, settings); }),
    stats: stats_(customers, activity, new Date()),
    recent: recent,
    user: userEmail_()
  };
}

function activityForClient_(a) {
  return { date: iso_(a.date), customerId: String(a.customerId), customerName: String(a.customerName || ''),
           type: String(a.type), amount: Number(a.amount) || 0, note: String(a.note || ''), by: String(a.by || '') };
}

function apiCustomer(id) {
  var settings = settings_();
  var c = readTable_(CRM.SHEETS.CUSTOMERS, CRM.CUSTOMER_COLS).rows.filter(function (r) { return String(r.id) === String(id); })[0];
  if (!c) throw new Error('Customer not found. It may have been deleted from the sheet.');
  var acts = readTable_(CRM.SHEETS.ACTIVITY, CRM.ACTIVITY_COLS).rows
    .filter(function (a) { return String(a.customerId) === String(id); })
    .sort(function (a, b) { return (toDate_(b.date) || 0) - (toDate_(a.date) || 0); })
    .map(activityForClient_);
  var client = forClient_(c, settings);
  return { customer: client, activity: acts, waMessages: waMessagesFor_(client, settings) };
}

/** Each WhatsApp template filled in for this customer, with its WhatsApp link (empty link if no valid number). */
function waMessagesFor_(client, settings) {
  var vals = messageValues_(client, settings);
  var list = messages_().map(function (m) {
    var text = fillMsg_(m.text, vals);
    return { name: m.name, text: text, link: waLink_(client.waNumber, text) };
  });
  list.push({ name: 'Blank message', text: '', link: waLink_(client.waNumber, '') });
  return list;
}

/** Adds a new customer (no id) or updates one (with id). */
function apiSaveCustomer(input) {
  var settings = settings_();
  var err = customerError_(input, settings.countryCode);
  if (err) throw new Error(err);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var t = readTable_(CRM.SHEETS.CUSTOMERS, CRM.CUSTOMER_COLS);
    var dup = findDuplicatePhone_(t.rows.map(function (r) { return forClient_(r, settings); }), input.phone, settings.countryCode, input.id || null);
    if (dup && !input.allowDuplicate) throw new Error('DUPLICATE:' + dup.id + ':' + dup.name);
    var phone = displayPhone_(normPhone_(input.phone, settings.countryCode));
    var whatsapp = input.whatsapp ? displayPhone_(normPhone_(input.whatsapp, settings.countryCode)) : '';
    var fields = {
      name: safeText_(input.name), phone: phone, whatsapp: whatsapp, email: safeText_(input.email),
      area: safeText_(input.area), tags: safeText_(parseTags_(input.tags).join(', ')), source: safeText_(input.source),
      notes: safeText_(input.notes)
    };
    var row, existing = null;
    if (input.id) {
      existing = t.rows.filter(function (r) { return String(r.id) === String(input.id); })[0];
      if (!existing) throw new Error('Customer not found. It may have been deleted from the sheet.');
      row = existing._row;
    } else {
      row = t.sheet.getLastRow() + 1;
      var now = new Date();
      fields.id = nextId_(t.rows.map(function (r) { return r.id; }));
      fields.firstVisit = now; fields.lastContact = now; fields.totalSpent = 0; fields.visits = 0;
      fields.addedBy = userEmail_();
    }
    writeFields_(t, row, fields);
    SpreadsheetApp.flush();
    return apiCustomer(input.id || fields.id);
  } finally {
    lock.releaseLock();
  }
}

/** Writes only the given fields into one row, keeping any other columns as they are. */
function writeFields_(t, row, fields) {
  Object.keys(fields).forEach(function (key) {
    var ci = t.index[key];
    if (ci === undefined || ci < 0) return;
    var cell = t.sheet.getRange(row, ci + 1);
    if (key === 'phone' || key === 'whatsapp') cell.setNumberFormat('@');
    cell.setValue(fields[key]);
  });
}

/** Logs a visit / purchase / call / note / WhatsApp and updates the customer's totals. */
function apiAddActivity(input) {
  var err = activityError_(input);
  if (err) throw new Error(err);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ct = readTable_(CRM.SHEETS.CUSTOMERS, CRM.CUSTOMER_COLS);
    var c = ct.rows.filter(function (r) { return String(r.id) === String(input.customerId); })[0];
    if (!c) throw new Error('Customer not found. It may have been deleted from the sheet.');
    var now = new Date();
    var amount = input.type === 'Purchase' ? Math.round(Number(input.amount) * 100) / 100 : '';
    var at = readTable_(CRM.SHEETS.ACTIVITY, CRM.ACTIVITY_COLS);
    var rowVals = [];
    for (var i = 0; i < at.width; i++) rowVals.push('');
    var put = function (k, v) { if (at.index[k] >= 0) rowVals[at.index[k]] = v; };
    put('date', now); put('customerId', String(c.id)); put('customerName', String(c.name));
    put('type', input.type); put('amount', amount); put('note', safeText_(input.note).slice(0, 1000)); put('by', userEmail_());
    var newRow = at.sheet.getLastRow() + 1;
    at.sheet.getRange(newRow, 1, 1, rowVals.length).setValues([rowVals]);
    if (at.index.date >= 0) at.sheet.getRange(newRow, at.index.date + 1).setNumberFormat('dd mmm yyyy, h:mm am/pm');
    if (at.index.amount >= 0) at.sheet.getRange(newRow, at.index.amount + 1).setNumberFormat('#,##0');

    var upd = { lastContact: now };
    if (input.type === 'Purchase') { upd.totalSpent = (Number(c.totalSpent) || 0) + amount; upd.visits = (Number(c.visits) || 0) + 1; }
    if (input.type === 'Visit') upd.visits = (Number(c.visits) || 0) + 1;
    writeFields_(ct, c._row, upd);
    SpreadsheetApp.flush();
    return apiCustomer(c.id);
  } finally {
    lock.releaseLock();
  }
}

/** Menu: rebuilds Last Contact, Total Spent and Visits from the Activity sheet (after manual edits). */
function recalcTotals() {
  var ct = readTable_(CRM.SHEETS.CUSTOMERS, CRM.CUSTOMER_COLS);
  var totals = totalsFromActivity_(readTable_(CRM.SHEETS.ACTIVITY, CRM.ACTIVITY_COLS).rows);
  ct.rows.forEach(function (c) {
    var t = totals[String(c.id)];
    if (!t) return;
    writeFields_(ct, c._row, { lastContact: t.lastContact || c.lastContact, totalSpent: t.totalSpent, visits: t.visits });
  });
  SpreadsheetApp.getActiveSpreadsheet().toast('Totals rebuilt from the Activity sheet.', '📇 CRM', 5);
}
