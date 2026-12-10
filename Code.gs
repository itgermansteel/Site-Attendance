// Google Apps Script - paste into script.google.com (from a Google Sheet: Extensions > Apps Script).
// Deploy > Manage deployments > Edit > New version  (or New deployment > Web app > Execute as Me, Access: Anyone).
const COLS = ['id','date','project','empId','name','role','status','checkIn','checkOut','remarks','gps','device','synced','by'];
// Set a private word here to switch the manager dashboard on. Leave empty to keep it off.
const MANAGER_KEY = '';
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
  sh.getRange(1, 1, 1, COLS.length).setValues([COLS]);
  const ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues().flat().map(String);
  body.logs.forEach(l => {
    l.gps = l.gps ? l.gps.lat + ',' + l.gps.lng : ''; l.device = body.device; l.synced = new Date().toISOString();
    const row = COLS.map(c => l[c] === undefined ? '' : l[c]), i = ids.indexOf(String(l.id));
    const r = i >= 0 ? i + 2 : Math.max(sh.getLastRow(), 1) + 1;
    sh.getRange(r, 1, 1, COLS.length).setNumberFormat('@').setValues([row]);   // plain text keeps dates/times exact
    if (i < 0) ids.push(String(l.id));
  });
}
function deleteLogs(list) {
  const sh = ss().getSheetByName('Logs'); if (!sh || sh.getLastRow() < 2) return;
  const gone = new Set(list.map(String)), ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().flat().map(String);
  for (let i = ids.length - 1; i >= 0; i--) if (gone.has(ids[i])) sh.deleteRow(i + 2);
}
function readLogs(from) {
  const sh = ss().getSheetByName('Logs'), out = [];
  if (!sh || sh.getLastRow() < 2) return { ok: true, logs: out };
  const tz = Session.getScriptTimeZone(), rows = sh.getRange(2, 1, sh.getLastRow() - 1, COLS.length).getValues();
  rows.forEach(r => {
    const o = {};
    COLS.forEach((c, i) => {
      let v = r[i];
      if (v instanceof Date) v = c === 'date' ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : Utilities.formatDate(v, tz, 'HH:mm:ss');
      o[c] = v === null || v === undefined ? '' : String(v);
    });
    if (o.id && o.date >= from) out.push(o);
  });
  return { ok: true, logs: out };
}
function savePing(p) {
  const sh = ss().getSheetByName('Presence') || ss().insertSheet('Presence');
  if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, 3).setValues([['id', 'name', 'lastSeen']]);
  const ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues().flat().map(String), i = ids.indexOf(String(p.id));
  const r = i >= 0 ? i + 2 : Math.max(sh.getLastRow(), 1) + 1;
  sh.getRange(r, 1, 1, 3).setNumberFormat('@').setValues([[String(p.id), p.n || '', p.t || new Date().toISOString()]]);
}
function readPresence() {
  const sh = ss().getSheetByName('Presence');
  if (!sh || sh.getLastRow() < 2) return { ok: true, users: [] };
  return { ok: true, users: sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().map(r => ({ id: String(r[0]), n: String(r[1]), t: String(r[2]) })) };
}
function dashData(p) {
  if (!MANAGER_KEY || p.key !== MANAGER_KEY) return { ok: false, error: 'denied' };
  const days = Math.min(Math.max(+p.days || 30, 1), 90), tz = Session.getScriptTimeZone();
  const from = Utilities.formatDate(new Date(Date.now() - days * 864e5), tz, 'yyyy-MM-dd');
  const r = readRoster();
  return {
    ok: true, ts: Date.now(),
    roster: { projects: r.projects || [], workers: r.workers || [], foremen: (r.foremen || []).map(f => ({ id: f.id, n: f.n })) },
    logs: readLogs(from).logs.map(l => { delete l.gps; delete l.device; delete l.synced; return l; }),
    presence: readPresence().users
  };
}
function doGet(e) {
  const p = (e && e.parameter) || {};
  const out = p.action === 'dash' ? dashData(p) : p.action === 'logs' ? readLogs(p.from || '0000-00-00') : p.action === 'presence' ? readPresence() : readRoster();
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.roster) saveRoster(b.roster);
    if (b.addWorker) { const r = readRoster(); if (!r.workers.some(w => String(w.id) === String(b.addWorker.id))) { r.workers.push(b.addWorker); r.ts = Date.now(); saveRoster(r); } }
    if (b.logs) saveLogs(b);
    if (b.deleteLogs) deleteLogs(b.deleteLogs);
    if (b.ping) savePing(b.ping);
  } finally { lock.releaseLock(); }
  return ContentService.createTextOutput('ok');
}
