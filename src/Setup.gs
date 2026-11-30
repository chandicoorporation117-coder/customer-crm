/**
 * Customer CRM — first-time setup and demo data.
 */

function setupAll() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());

  var cust = ensureSheet_(ss, CRM.SHEETS.CUSTOMERS, headersOf_(CRM.CUSTOMER_COLS));
  var act = ensureSheet_(ss, CRM.SHEETS.ACTIVITY, headersOf_(CRM.ACTIVITY_COLS));
  var msg = ensureSheet_(ss, CRM.SHEETS.MESSAGES, headersOf_(CRM.MESSAGE_COLS));
  var set = ensureSheet_(ss, CRM.SHEETS.SETTINGS, ['Setting', 'Value', 'What it does']);

  // Formats: phones stay text, dates readable, money with commas.
  var colOf = function (cols, key) { for (var i = 0; i < cols.length; i++) if (cols[i][1] === key) return i + 1; return 0; };
  var rows = 2000;
  cust.getRange(2, colOf(CRM.CUSTOMER_COLS, 'phone'), rows, 2).setNumberFormat('@');
  cust.getRange(2, colOf(CRM.CUSTOMER_COLS, 'firstVisit'), rows, 2).setNumberFormat('dd mmm yyyy');
  cust.getRange(2, colOf(CRM.CUSTOMER_COLS, 'totalSpent'), rows, 1).setNumberFormat('#,##0');
  act.getRange(2, colOf(CRM.ACTIVITY_COLS, 'date'), rows, 1).setNumberFormat('dd mmm yyyy, h:mm am/pm');
  act.getRange(2, colOf(CRM.ACTIVITY_COLS, 'amount'), rows, 1).setNumberFormat('#,##0');
  act.getRange(2, colOf(CRM.ACTIVITY_COLS, 'type'), rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(ACTIVITY_TYPES, true).setAllowInvalid(false).build());

  if (set.getLastRow() < 2) set.getRange(2, 1, CRM.SETTINGS.length, 3).setValues(CRM.SETTINGS);
  if (msg.getLastRow() < 2) msg.getRange(2, 1, CRM.MESSAGES.length, 2).setValues(CRM.MESSAGES);
  msg.getRange('B:B').setWrap(true);
  msg.setColumnWidth(1, 160); msg.setColumnWidth(2, 560);
  set.setColumnWidth(1, 150); set.setColumnWidth(2, 320); set.setColumnWidth(3, 520);
  set.getRange('C:C').setFontColor('#52525B');
  cust.setColumnWidth(2, 170); cust.setColumnWidths(3, 2, 135); cust.setColumnWidth(13, 260);
  act.setColumnWidth(1, 165); act.setColumnWidth(3, 160); act.setColumnWidth(6, 320);

  // Remove the empty starter sheet if it is still there.
  var first = ss.getSheetByName('Sheet1');
  if (first && first.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(first);
  ss.setActiveSheet(cust);

  var ui = SpreadsheetApp.getUi();
  if (cust.getLastRow() < 2) {
    var r = ui.alert('Setup done', 'Sheets are ready. Add 20 sample customers so you can try the app?\n\n(They are made up. Phone numbers use the unused 0399 range.)', ui.ButtonSet.YES_NO);
    if (r === ui.Button.YES) addSampleData_(); else showAppLink();
  } else {
    ui.alert('Setup done', 'All four sheets are in place. Your existing customers were not changed.', ui.ButtonSet.OK);
  }
}

function ensureSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  var have = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(normKey_) : [];
  var add = headers.filter(function (h) { return have.indexOf(normKey_(h)) < 0; });
  if (!have.filter(String).length) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else if (add.length) {
    sh.getRange(1, have.length + 1, 1, add.length).setValues([add]);
  }
  var width = Math.max(sh.getLastColumn(), headers.length);
  sh.getRange(1, 1, 1, width).setFontWeight('bold').setBackground('#0A0A0A').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  return sh;
}

function addSampleData() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert('Add sample customers?', 'This adds 20 made-up customers and their history. Your own customers stay as they are.', ui.ButtonSet.YES_NO);
  if (r === ui.Button.YES) addSampleData_();
}

/** 20 made-up Lahore customers with ~3 months of history. Phones are 0399-xxxxxxx (not issued in Pakistan). */
function addSampleData_() {
  var people = [
    ['Ayesha Malik', 'Johar Town', 'VIP, Regular', 'Instagram'], ['Bilal Ahmed', 'Model Town', 'Regular', 'Walk-in'],
    ['Fatima Noor', 'Gulberg', 'VIP', 'Referral'], ['Hamza Iqbal', 'DHA Phase 5', 'Wholesale', 'WhatsApp'],
    ['Sana Tariq', 'Iqbal Town', 'Regular', 'Facebook'], ['Usman Sheikh', 'Bahria Town', 'New', 'Website'],
    ['Zainab Rehman', 'Faisal Town', 'Regular', 'Walk-in'], ['Omer Farooq', 'Wapda Town', 'Wholesale, VIP', 'Referral'],
    ['Hira Javed', 'Township', 'New', 'Instagram'], ['Ali Hassan', 'Cantt', 'Inactive', 'Walk-in'],
    ['Maryam Aslam', 'Garden Town', 'Regular', 'WhatsApp'], ['Saad Qureshi', 'Johar Town', 'VIP', 'Facebook'],
    ['Nimra Khalid', 'Valencia', 'New', 'Instagram'], ['Danish Mehmood', 'Samanabad', 'Regular', 'Walk-in'],
    ['Iqra Shahid', 'Allama Iqbal Town', 'Regular', 'Referral'], ['Kamran Butt', 'Shadman', 'Wholesale', 'WhatsApp'],
    ['Areeba Saleem', 'DHA Phase 6', 'VIP', 'Website'], ['Fahad Raza', 'Ichhra', 'Inactive', 'Walk-in'],
    ['Mahnoor Ali', 'Gulberg', 'New', 'Facebook'], ['Talha Yousaf', 'Model Town', 'Regular', 'Referral']
  ];
  var notesFor = ['Prefers evening calls.', 'Likes the new range.', '', 'Asks for bulk discount.', '', 'Came with a friend.',
                  '', 'Orders every month.', 'First order via Instagram.', 'Has not visited since summer.'];

  var ct = readTable_(CRM.SHEETS.CUSTOMERS, CRM.CUSTOMER_COLS);
  var at = readTable_(CRM.SHEETS.ACTIVITY, CRM.ACTIVITY_COLS);
  var ids = ct.rows.map(function (x) { return x.id; });
  var now = new Date(), day = 86400000;
  var seed = 7;
  var rand = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };

  var custRows = [], actRows = [];
  people.forEach(function (p, i) {
    var id = nextId_(ids); ids.push(id);
    var phone = '+92 399 ' + String(1000001 + i * 37);
    var inactive = p[2].indexOf('Inactive') >= 0, isNew = p[2].indexOf('New') >= 0;
    var n = inactive ? 1 : isNew ? 1 + Math.floor(rand() * 2) : 2 + Math.floor(rand() * 4);
    var acts = [];
    for (var k = 0; k < n; k++) {
      var ago = inactive ? 70 + Math.floor(rand() * 20) : isNew ? Math.floor(rand() * Math.min(12, now.getDate() || 1)) : Math.floor(rand() * 85);
      var d = new Date(now.getTime() - ago * day - Math.floor(rand() * 8) * 3600000);
      var big = p[2].indexOf('Wholesale') >= 0 ? 6 : p[2].indexOf('VIP') >= 0 ? 3 : 1;
      var roll = rand();
      if (roll < 0.62) acts.push([d, id, p[0], 'Purchase', Math.round((800 + rand() * 5200) * big / 50) * 50, '', 'demo']);
      else if (roll < 0.8) acts.push([d, id, p[0], 'Visit', '', 'Looked at new stock.', 'demo']);
      else if (roll < 0.92) acts.push([d, id, p[0], 'Call', '', 'Asked about prices.', 'demo']);
      else acts.push([d, id, p[0], 'WhatsApp', '', 'Sent: New offer', 'demo']);
    }
    acts.sort(function (a, b) { return a[0] - b[0]; });
    var tot = totalsFromActivity_(acts.map(function (a) { return { date: a[0], customerId: a[1], type: a[3], amount: a[4] }; }))[id];
    custRows.push([id, p[0], phone, i % 3 === 0 ? '' : phone, '', p[1], p[2], p[3], acts[0][0], tot.lastContact,
                   tot.totalSpent, tot.visits, notesFor[i % notesFor.length], 'demo']);
    actRows = actRows.concat(acts);
  });

  // Write in the sheet's own column order.
  var place = function (t, cols, rowsIn) {
    return rowsIn.map(function (r) {
      var out = []; for (var i = 0; i < t.width; i++) out.push('');
      cols.forEach(function (c, j) { if (t.index[c[1]] >= 0) out[t.index[c[1]]] = r[j]; });
      return out;
    });
  };
  ct.sheet.getRange(ct.sheet.getLastRow() + 1, 1, custRows.length, ct.width).setValues(place(ct, CRM.CUSTOMER_COLS, custRows));
  actRows.sort(function (a, b) { return a[0] - b[0]; });
  at.sheet.getRange(at.sheet.getLastRow() + 1, 1, actRows.length, at.width).setValues(place(at, CRM.ACTIVITY_COLS, actRows));
  SpreadsheetApp.getActiveSpreadsheet().toast('Added 20 sample customers and ' + actRows.length + ' history entries.', '📇 CRM', 6);
}
