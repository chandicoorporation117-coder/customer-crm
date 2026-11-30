/**
 * Customer CRM — pure helpers (no Google services), so they can be tested in Node.
 */

/** Turns any Pakistani-style phone into international digits: "0324-0258090" -> "923240258090". '' if it can't. */
function normPhone_(raw, countryCode) {
  var cc = String(countryCode || '92').replace(/\D/g, '');
  var d = String(raw == null ? '' : raw).replace(/\D/g, '');
  if (!d) return '';
  if (d.indexOf('00') === 0) d = d.slice(2);                       // 0092...
  if (d.charAt(0) === '0' && d.length >= 10 && d.length <= 11) d = cc + d.slice(1);   // 0324xxxxxxx
  else if (d.length === 10 && d.charAt(0) === '3' && cc === '92') d = cc + d;        // 324xxxxxxx
  if (d.length < 10 || d.length > 15) return '';
  return d;
}

/** "923240258090" -> "+92 324 0258090" (Pakistan mobile); other numbers just get a +. */
function displayPhone_(intl) {
  var d = String(intl || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.indexOf('92') === 0 && d.length === 12) return '+92 ' + d.slice(2, 5) + ' ' + d.slice(5);
  return '+' + d;
}

/**
 * WhatsApp link with the message already typed. The person still presses Send in WhatsApp.
 * Uses api.whatsapp.com/send directly: the short wa.me link breaks emoji while redirecting.
 */
function waLink_(intl, text) {
  var d = String(intl || '').replace(/\D/g, '');
  if (!d) return '';
  return 'https://api.whatsapp.com/send?phone=' + d + (text ? '&text=' + encodeURIComponent(text) : '');
}

function normKey_(k) { return String(k).toLowerCase().replace(/\s+/g, ' ').trim(); }

/** Fills {{Name}}, {{First Name}}, {{Business Name}} ... (case and spacing don't matter). Unknown tags stay visible. */
function fillMsg_(text, values) {
  var v = {};
  Object.keys(values || {}).forEach(function (k) { v[normKey_(k)] = values[k]; });
  return String(text || '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, function (m, key) {
    var val = v[normKey_(key)];
    return (val === undefined || val === null || val === '') ? m : String(val);
  });
}

/** Values a message template can use for one customer. */
function messageValues_(customer, settings) {
  var name = String(customer.name || '').trim();
  return {
    'Name': name,
    'First Name': name.split(/\s+/)[0] || name,
    'Business Name': settings.businessName || '',
    'Area': customer.area || '',
    'Total Spent': money_(customer.totalSpent || 0, settings.currency)
  };
}

function parseTags_(s) {
  var seen = {}, out = [];
  String(s || '').split(/[,;]+/).forEach(function (t) {
    t = t.trim(); var k = t.toLowerCase();
    if (t && !seen[k]) { seen[k] = 1; out.push(t); }
  });
  return out;
}

function money_(n, currency) {
  var v = Math.round(Number(n) || 0);
  var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (v < 0 ? '-' : '') + (currency ? currency + ' ' : '') + s;
}

/** Next ID after the highest existing "C-0012" style ID. */
function nextId_(ids) {
  var max = 0;
  (ids || []).forEach(function (id) {
    var m = String(id).match(/(\d+)\s*$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  var n = String(max + 1);
  while (n.length < 4) n = '0' + n;
  return 'C-' + n;
}

/** Search by name, phone (any format), area, tags or notes; optional tag filter. */
function searchCustomers_(list, query, tag) {
  var q = String(query || '').toLowerCase().trim();
  var qDigits = q.replace(/\D/g, '');
  var t = String(tag || '').toLowerCase().trim();
  return (list || []).filter(function (c) {
    if (t && parseTags_(c.tags).map(function (x) { return x.toLowerCase(); }).indexOf(t) < 0) return false;
    if (!q) return true;
    var hay = [c.name, c.area, c.tags, c.email, c.source, c.notes].join(' ').toLowerCase();
    if (hay.indexOf(q) >= 0) return true;
    if (qDigits.length >= 4) {
      var phones = [c.phone, c.whatsapp].map(function (p) { return String(p || '').replace(/\D/g, ''); }).join(' ');
      var local = qDigits.charAt(0) === '0' ? qDigits.slice(1) : qDigits;   // "0324..." also finds "92324..."
      if (phones.indexOf(qDigits) >= 0 || phones.indexOf(local) >= 0) return true;
    }
    return false;
  });
}

/** Finds another customer with the same phone (any format). Returns that customer or null. */
function findDuplicatePhone_(list, phone, countryCode, exceptId) {
  var p = normPhone_(phone, countryCode);
  if (!p) return null;
  for (var i = 0; i < (list || []).length; i++) {
    var c = list[i];
    if (exceptId && c.id === exceptId) continue;
    if (normPhone_(c.phone, countryCode) === p || normPhone_(c.whatsapp, countryCode) === p) return c;
  }
  return null;
}

function toDate_(v) {
  if (v instanceof Date) return v;
  if (v === '' || v == null) return null;
  var d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function sameMonth_(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth(); }

/** Dashboard numbers. customers: [{firstVisit,lastContact,tags}], activity: [{date,type,amount}] */
function stats_(customers, activity, now) {
  now = now || new Date();
  var day = 24 * 3600 * 1000;
  var s = { total: 0, newThisMonth: 0, active30: 0, salesThisMonth: 0, purchasesThisMonth: 0, topTags: [] };
  var tagCount = {};
  (customers || []).forEach(function (c) {
    s.total++;
    var fv = toDate_(c.firstVisit), lc = toDate_(c.lastContact);
    if (sameMonth_(fv, now)) s.newThisMonth++;
    if (lc && (now - lc) <= 30 * day && lc <= now) s.active30++;
    parseTags_(c.tags).forEach(function (tg) { tagCount[tg] = (tagCount[tg] || 0) + 1; });
  });
  (activity || []).forEach(function (a) {
    var d = toDate_(a.date);
    if (String(a.type).toLowerCase() === 'purchase' && sameMonth_(d, now)) {
      s.salesThisMonth += Number(a.amount) || 0;
      s.purchasesThisMonth++;
    }
  });
  s.topTags = Object.keys(tagCount).map(function (k) { return { tag: k, count: tagCount[k] }; })
    .sort(function (a, b) { return b.count - a.count || a.tag.localeCompare(b.tag); }).slice(0, 5);
  return s;
}

/** Recomputes Last Contact / Total Spent / Visits per customer ID from the activity log. */
function totalsFromActivity_(activity) {
  var t = {};
  (activity || []).forEach(function (a) {
    var id = String(a.customerId || '').trim(); if (!id) return;
    var x = t[id] || (t[id] = { lastContact: null, totalSpent: 0, visits: 0 });
    var d = toDate_(a.date);
    if (d && (!x.lastContact || d > x.lastContact)) x.lastContact = d;
    var type = String(a.type).toLowerCase();
    if (type === 'purchase') { x.totalSpent += Number(a.amount) || 0; x.visits++; }
    else if (type === 'visit') x.visits++;
  });
  return t;
}

var ACTIVITY_TYPES = ['Visit', 'Purchase', 'Call', 'Note', 'WhatsApp'];

/** Checks a new activity entry; returns an error message or ''. */
function activityError_(a) {
  if (!a || !String(a.customerId || '').trim()) return 'Customer is missing.';
  if (ACTIVITY_TYPES.indexOf(a.type) < 0) return 'Unknown type: ' + a.type;
  if (a.type === 'Purchase') {
    var n = Number(a.amount);
    if (!(n > 0)) return 'Enter the purchase amount.';
  }
  if (a.type === 'Note' && !String(a.note || '').trim()) return 'Write the note first.';
  return '';
}

/** Checks a customer before saving; returns an error message or ''. */
function customerError_(c, countryCode) {
  if (!c || !String(c.name || '').trim()) return 'Name is required.';
  if (String(c.name).length > 80) return 'Name is too long.';
  if (!normPhone_(c.phone, countryCode)) return 'Enter a valid phone number, e.g. 0324-0258090.';
  if (c.whatsapp && !normPhone_(c.whatsapp, countryCode)) return 'The WhatsApp number does not look right.';
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(c.email).trim())) return 'The email address does not look right.';
  return '';
}
