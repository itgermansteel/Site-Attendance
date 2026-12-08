// Google Apps Script - paste into script.google.com (from a Google Sheet: Extensions > Apps Script).
// Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone. Copy the /exec URL into the app's Settings.
const COLS = ['id','date','project','empId','name','role','status','checkIn','checkOut','remarks','gps','device','synced'];
function doPost(e) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Logs') || SpreadsheetApp.getActiveSpreadsheet().insertSheet('Logs');
  if (sh.getLastRow() === 0) sh.appendRow(COLS);
  const body = JSON.parse(e.postData.contents);
  const ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues().flat().map(String);
  body.logs.forEach(l => {
    l.gps = l.gps ? l.gps.lat + ',' + l.gps.lng : ''; l.device = body.device; l.synced = new Date();
    const row = COLS.map(c => l[c] === undefined ? '' : l[c]);
    const i = ids.indexOf(String(l.id));
    if (i >= 0) sh.getRange(i + 2, 1, 1, COLS.length).setValues([row]); else { sh.appendRow(row); ids.push(String(l.id)); }
  });
  return ContentService.createTextOutput('ok');
}
