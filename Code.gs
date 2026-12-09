// Google Apps Script - paste into script.google.com (from a Google Sheet: Extensions > Apps Script).
// Deploy > Manage deployments > Edit > New version  (or New deployment > Web app > Execute as Me, Access: Anyone).
const COLS = ['id','date','project','empId','name','role','status','checkIn','checkOut','remarks','gps','device','synced','by'];
const ss = () => SpreadsheetApp.getActiveSpreadsheet();
function readRoster() {
  const sh = ss().getSheetByName('Roster');
  if (!sh || sh.getLastRow() === 0) return { projects: [], workers: [], ts: 0 };
  return JSON.parse(sh.getRange(1, 1, sh.getLastRow(), 1).getValues().flat().join(''));
}
function saveRoster(r) {
  const sh = ss().getSheetByName('Roster') || ss().insertSheet('Roster');
  sh.clear(); const s = JSON.stringify(r), rows = [];
  for (let i = 0; i < s.length; i += 40000) rows.push([s.slice(i, i + 40000)]);
  sh.getRange(1, 1, rows.length, 1).setNumberFormat('@').setValues(rows);
}
function saveLogs(body) {
  const sh = ss().getSheetByName('Logs') || ss().insertSheet('Logs');
  if (sh.getLastRow() === 0) sh.appendRow(COLS); else sh.getRange(1, 1, 1, COLS.length).setValues([COLS]);
  const ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues().flat().map(String);
  body.logs.forEach(l => {
    l.gps = l.gps ? l.gps.lat + ',' + l.gps.lng : ''; l.device = body.device; l.synced = new Date();
    const row = COLS.map(c => l[c] === undefined ? '' : l[c]), i = ids.indexOf(String(l.id));
    if (i >= 0) sh.getRange(i + 2, 1, 1, COLS.length).setValues([row]); else { sh.appendRow(row); ids.push(String(l.id)); }
  });
}
function doGet() { return ContentService.createTextOutput(JSON.stringify(readRoster())).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.roster) saveRoster(b.roster);
    if (b.addWorker) { const r = readRoster(); if (!r.workers.some(w => String(w.id) === String(b.addWorker.id))) { r.workers.push(b.addWorker); r.ts = Date.now(); saveRoster(r); } }
    if (b.logs) saveLogs(b);
  } finally { lock.releaseLock(); }
  return ContentService.createTextOutput('ok');
}
