/**
 * Customer CRM by Chandi Systems — the phone app and the sheet menu.
 */

function doGet() {
  var t = HtmlService.createTemplateFromFile('App');
  var name = 'Customer CRM';
  try { name = settings_().businessName + ' · CRM'; } catch (e) { /* not set up yet: the app shows the error */ }
  return t.evaluate()
    .setTitle(name)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Lets App.html pull in Styles.html and Script.html. */
function include_(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

function onOpen() {
  SpreadsheetApp.getUi().createMenu('📇 CRM')
    .addItem('📱 Open the phone app', 'showAppLink')
    .addSeparator()
    .addItem('🔄 Rebuild totals from Activity', 'recalcTotals')
    .addItem('🧪 Add sample customers', 'addSampleData')
    .addItem('⚙️ Set up sheets', 'setupAll')
    .addToUi();
}

function showAppLink() {
  var url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) { url = ''; }
  var html;
  if (!url) {
    html = '<p style="font-family:Arial;font-size:14px;line-height:1.5">The phone app is not published yet.<br><br>' +
      'In <b>Extensions → Apps Script</b>, click <b>Deploy → New deployment</b>, choose <b>Web app</b>, set ' +
      '<b>Execute as: User accessing the web app</b> and <b>Who has access: Anyone with a Google account</b>, then Deploy.</p>';
  } else {
    var safe = url.replace(/"/g, '&quot;');
    html = '<div style="font-family:Arial;font-size:14px;line-height:1.5">' +
      '<p><a href="' + safe + '" target="_blank" style="font-size:16px;font-weight:bold;color:#0F766E">Open the CRM app ↗</a></p>' +
      '<p>Send this link to your phone and add it to the home screen (Chrome menu → Add to Home screen).</p>' +
      '<p style="word-break:break-all;color:#555">' + safe + '</p>' +
      '<p style="color:#555">Staff can use it too: share this Google Sheet with them as <b>Editor</b>. ' +
      'People the sheet is not shared with cannot see any customers.</p></div>';
  }
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(420).setHeight(260), '📱 CRM phone app');
}
