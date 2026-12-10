/* Site Attendance Tracker v6 - PWA add-ons: backup/restore, close-day lock, audit trail,
   open-shift warning, GPS stamp, optional Google Sheets sync, reports + overtime, install, dark mode. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const K = { lock: 'att_locked_days', audit: 'att_audit', url: 'att_sync_url', gps: 'att_gps', ot: 'att_ot_h', max: 'att_max_open_h', hashes: 'att_synced' };
  const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => getLocalDateStr();
  const qs = new URLSearchParams(location.search);
  if (qs.get('sync')) put(K.url, qs.get('sync'));
  const isForeman = /foreman(\.html)?\/?$/i.test(location.pathname);   /* foreman.html = foreman copy, index.html = admin */

  if (isForeman) {
    document.body.classList.add('is-foreman-copy');
    const b = $('modeBadge'); if (b) { b.textContent = 'Foreman Site Copy'; b.className = 'mode-badge mode-foreman'; }
  }

  /* ---------- styles: dark mode, touch targets, new UI ---------- */
  const st = document.createElement('style');
  st.textContent = `
  button[onclick*="downloadForemanHTML"]{display:none!important}
  body{padding-bottom:calc(16px + env(safe-area-inset-bottom));padding-top:calc(16px + env(safe-area-inset-top))}
  @media (pointer:coarse){button,input,select{min-height:44px}.btn-mini{min-height:36px}}
  @media (prefers-color-scheme:dark){
html:not([data-theme=light]){--bg:#0b1220;--card:#131c2e;--text:#e5eaf3;--muted:#94a3b8;--border:#2a3750;--surface-soft:#0f1829;--primary:#3b5bdb}
html:not([data-theme=light]) input[type=text],html:not([data-theme=light]) input[type=date],html:not([data-theme=light]) input[type=time],html:not([data-theme=light]) input[type=number],html:not([data-theme=light]) input[type=url],html:not([data-theme=light]) select{background:#0f1829;color:var(--text)}
html:not([data-theme=light]) h1,html:not([data-theme=light]) .card h2{color:#c7d2fe}
html:not([data-theme=light]) table,html:not([data-theme=light]) th,html:not([data-theme=light]) td{color:var(--text)}
html:not([data-theme=light]) th{background:#0f1829!important}
html:not([data-theme=light]) td{border-color:var(--border)!important}
html:not([data-theme=light]) button.btn-mini{background:#26344f;color:#e5eaf3}
}
  
html[data-theme=dark]{--bg:#0b1220;--card:#131c2e;--text:#e5eaf3;--muted:#94a3b8;--border:#2a3750;--surface-soft:#0f1829;--primary:#3b5bdb}
html[data-theme=dark] input[type=text],html[data-theme=dark] input[type=date],html[data-theme=dark] input[type=time],html[data-theme=dark] input[type=number],html[data-theme=dark] input[type=url],html[data-theme=dark] select{background:#0f1829;color:var(--text)}
html[data-theme=dark] h1,html[data-theme=dark] .card h2{color:#c7d2fe}
html[data-theme=dark] table,html[data-theme=dark] th,html[data-theme=dark] td{color:var(--text)}
html[data-theme=dark] th{background:#0f1829!important}
html[data-theme=dark] td{border-color:var(--border)!important}
html[data-theme=dark] button.btn-mini{background:#26344f;color:#e5eaf3}

  #pxBanner{display:none;background:#fef3c7;color:#78350f;border:1px solid #f59e0b;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-weight:600;font-size:.9rem}
  #pxBanner button{width:auto;display:inline-block;margin-left:8px;padding:5px 10px;font-size:.8rem}
  .px-chip{font-size:.72rem;font-weight:700;padding:3px 9px;border-radius:999px;background:#e2e8f0;color:#334155}
  .px-chip.ok{background:#dcfce7;color:#166534}.px-chip.warn{background:#fee2e2;color:#991b1b}
  #pxDlg,#pxWho{border:1px solid var(--border);border-radius:12px;padding:18px;max-width:760px;width:94vw;background:var(--card);color:var(--text)}
  #pxDlg::backdrop,#pxWho::backdrop{background:rgba(15,23,42,.55)} #pxDlg h3,#pxWho h3{margin:0 0 10px}
  #pxDlg table{width:100%;border-collapse:collapse;font-size:.85rem} #pxDlg th,#pxDlg td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:left}
  #pxDlg .row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;align-items:flex-end} #pxDlg .row>div{flex:1;min-width:140px}
  #pxDlg .scroll{max-height:45vh;overflow:auto}`;
  document.head.appendChild(st);

  /* ---------- header buttons ---------- */
  const bar = document.querySelector('.header-actions');
  const mk = (txt, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.className = 'btn-sec ' + (cls || ''); b.onclick = fn; bar.appendChild(b); return b; };
  const chipHost = document.querySelector('.clock');
  const chip = document.createElement('span'); chip.className = 'px-chip'; chip.style.marginLeft = '8px'; chipHost.after(chip);
  const lockBtn = mk('', toggleLockToday);
  mk('Reports', openReports); mk('Users', openUsers, 'admin-only'); mk('Backup', backup); mk('Restore', () => $('pxRestore').click(), 'admin-only');
  mk('Settings', openSettings);
  const TH = ['auto', 'light', 'dark'], applyTheme = () => { const t = get('att_theme', 'auto'); if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t); themeBtn.textContent = 'Theme: ' + t[0].toUpperCase() + t.slice(1); };
  const themeBtn = mk('', () => { put('att_theme', TH[(TH.indexOf(get('att_theme', 'auto')) + 1) % 3]); applyTheme(); }); applyTheme();
  const instBtn = mk('Install App', async () => { if (deferred) { deferred.prompt(); deferred = null; instBtn.style.display = 'none'; } }); instBtn.style.display = 'none';
  const rf = document.createElement('input'); rf.type = 'file'; rf.id = 'pxRestore'; rf.accept = '.json'; rf.style.display = 'none'; rf.onchange = restore; document.body.appendChild(rf);
  const banner = document.createElement('div'); banner.id = 'pxBanner'; document.querySelector('.kpi-strip').before(banner);
  const dlg = document.createElement('dialog'); dlg.id = 'pxDlg'; document.body.appendChild(dlg);
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; instBtn.style.display = ''; });

  function status() {
    const on = navigator.onLine, url = get(K.url, '');
    chip.textContent = !on ? 'Offline' : url ? 'Sync: ' + (chip.dataset.s || 'ready') : 'Online';
    chip.className = 'px-chip ' + (!on ? 'warn' : chip.dataset.s === 'ok' ? 'ok' : '');
    const locked = get(K.lock, []).includes(today());
    lockBtn.textContent = locked ? 'Day Closed (tap to reopen)' : 'Close Day';
    lockBtn.style.background = locked ? '#b91c1c' : '';
    lockBtn.classList.toggle('admin-only', false);
  }
  addEventListener('online', () => { status(); sync(); }); addEventListener('offline', status);

  /* ---------- close-day lock ---------- */
  const isLocked = d => get(K.lock, []).includes(d);
  function toggleLockToday() {
    const sel = prompt('Which date do you want to close or reopen?\n(Night shift: use the date the shift STARTED)', today());
    if (sel === null) return;
    const d = sel.trim(), l = get(K.lock, []);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return alert('Use the format YYYY-MM-DD.');
    if (l.includes(d)) {
      if (isForeman) return alert('Only the admin copy can reopen a closed day.');
      if (confirm('Reopen ' + d + '?')) put(K.lock, l.filter(x => x !== d));
    } else {
      const open = logs.filter(x => x.date === d && getEntryStatus(x) === 'active').length;
      if (confirm((open ? open + ' worker(s) are still checked in.\n' : '') + 'Close ' + d + '? Records for this day will be locked.')) { l.push(d); put(K.lock, l); audit('day-closed', d); }
    }
    status();
  }
  const guardToday = n => { const o = window[n]; if (typeof o !== 'function') return; window[n] = function () { if (isLocked(today())) return alert('Today is closed. Reopen it to make changes.'); return o.apply(this, arguments); }; };
  ['recordBatchPunch', 'markSelectedAbsent', 'transferSelectedWorkers'].forEach(guardToday);
  const guardLog = (n, idOf) => { const o = window[n]; if (typeof o !== 'function') return; window[n] = function () { const l = logs.find(x => x.id === idOf.apply(this, arguments)); if (l && isLocked(l.date)) return alert(l.date + ' is closed. Reopen it to edit.'); return o.apply(this, arguments); }; };
  guardLog('saveEditedLog', () => $('editLogId').value); guardLog('deleteSingleLog', id => id);
  const oc = window.clearAllLogs; if (typeof oc === 'function') window.clearAllLogs = function () { if (get(K.lock, []).length) return alert('Clear is disabled while closed days exist. Use Backup first, then reopen days.'); return oc.apply(this, arguments); };

  /* ---------- audit trail + GPS stamp + sync hook ---------- */
  let pos = null;
  function getPos() { if (!get(K.gps, false) || !navigator.geolocation) return; navigator.geolocation.getCurrentPosition(p => { pos = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), acc: Math.round(p.coords.accuracy) }; }, () => {}, { maximumAge: 60000, timeout: 8000 }); }
  getPos(); setInterval(getPos, 120000);
  document.addEventListener('pointerdown', e => { if (e.target.closest('.actions-row,.quick-add-panel')) getPos(); }, true);
  let prev = new Map(logs.map(l => [l.id, JSON.stringify(l)]));
  function audit(a, d) { const t = get(K.audit, []); t.unshift({ t: new Date().toISOString(), u: who(), a, d }); put(K.audit, t.slice(0, 1500)); }
  const origSet = window.safeStorageSet;
  window.safeStorageSet = function (k, v) {
    if (k === LOGS_KEY) {
      logs.forEach(l => { if (!prev.has(l.id)) { if (pos && !l.gps) l.gps = pos; if (!l.by) l.by = who(); } });
      v = JSON.stringify(logs); const cur = new Map(logs.map(l => [l.id, JSON.stringify(l)]));
      cur.forEach((s, id) => { const l = logs.find(x => x.id === id), lab = l.name + ' @ ' + l.project + ' ' + l.date; if (!prev.has(id)) audit('added', lab); else if (prev.get(id) !== s) audit('edited', lab); });
      prev.forEach((s, id) => { if (!cur.has(id)) { const o = JSON.parse(s); audit('deleted', o.name + ' @ ' + o.project + ' ' + o.date); queueDel(id); } });
      prev = cur; const r = origSet(k, v); sync(); return r;
    }
    if (k === WORKERS_KEY && isForeman) { workers.forEach(w => { if (!pw.has(w.id)) { w.by = 'foreman'; post({ type: 'addWorker', worker: w }); } }); v = JSON.stringify(workers); }
    const r2 = origSet(k, v);
    if (k === PROJECTS_KEY || k === WORKERS_KEY) { pw = new Set(workers.map(w => w.id)); if (!isForeman && !pulling) { put('att_rdirty', true); pushRoster(); } }
    return r2;
  };

  /* ---------- roster sync: master -> foremen via the Google Sheet ---------- */
  let pw = new Set(workers.map(w => w.id)), rt = null, pulling = false;
  function post(b) { const u = get(K.url, ''); if (!u || !navigator.onLine) return Promise.resolve(false); return fetch(u, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(b) }).then(() => true).catch(() => false); }
  function pushRoster() {
    if (isForeman || pulling || (!projects.length && !workers.length)) return;
    clearTimeout(rt); rt = setTimeout(async () => { if (await postJson({ type: 'roster', projects, workers })) put('att_rdirty', false); }, 2000);
  }
  function applyRoster(sp, sw) {
    if (JSON.stringify([sp, sw]) === JSON.stringify([projects, workers])) return;
    pulling = true; const sel = $('projectSelect').value;
    projects = sp; workers = sw; origSet(PROJECTS_KEY, JSON.stringify(projects)); origSet(WORKERS_KEY, JSON.stringify(workers)); pw = new Set(workers.map(w => w.id));
    [...selectedWorkerIds].forEach(id => { if (!workers.some(w => w.id === id)) selectedWorkerIds.delete(id); });
    ['renderProjects', 'renderWorkers', 'renderWorkerChecklist'].forEach(f => { try { window[f](); } catch (e) {} });
    if (sel && [...$('projectSelect').options].some(o => o.value === sel)) $('projectSelect').value = sel;
    pulling = false; showToast('Projects / workers list updated');
  }
  async function pull() {
    const u = get(K.url, ''); if (!u || !navigator.onLine || pulling) return;
    if (!isForeman && get('att_rdirty', false)) return pushRoster();
    try {
      const r = await fetch(u + (u.includes('?') ? '&' : '?') + 't=' + Date.now()), d = await r.json(); if (!d || !Array.isArray(d.workers)) return;
      let sw = d.workers, sp = d.projects || [];
      if (isForeman) {
        const ids = new Set(sw.map(w => w.id)), conf = get('att_conf', []), keep = [];
        workers.filter(w => w.by === 'foreman').forEach(w => { if (ids.has(w.id)) { if (!conf.includes(w.id)) conf.push(w.id); } else if (!conf.includes(w.id)) { keep.push(w); post({ type: 'addWorker', worker: w }); } });
        put('att_conf', conf); sw = sw.concat(keep);
      } else {
        const have = new Set(workers.map(w => w.id)), add = sw.filter(w => w.by === 'foreman' && !have.has(w.id));
        if (!add.length) return; sw = workers.concat(add); sp = projects;
      }
      applyRoster(sp, sw);
    } catch (e) {}
  }
  if (!isForeman && get(K.url, '') && !get('att_rseeded', false)) { put('att_rseeded', true); put('att_rdirty', true); pushRoster(); }
  pull(); setInterval(pull, 90000); addEventListener('online', pull); document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });

  /* ---------- open-shift warning ---------- */
  function checkOpen() {
    const max = get(K.max, 12), now = new Date(), d = today();
    const bad = logs.filter(l => getEntryStatus(l) === 'active' && (now - new Date(l.date + 'T' + l.checkIn)) / 36e5 > max);
    banner.style.display = bad.length ? 'block' : 'none';
    if (!bad.length) return;
    banner.innerHTML = '&#9888; ' + bad.length + ' worker(s) still checked in (' + esc(bad.slice(0, 3).map(l => l.name).join(', ')) + (bad.length > 3 ? '...' : '') + '). Forgotten check-out?';
    const b = document.createElement('button'); b.textContent = 'Fix first'; b.onclick = () => openEditModal(bad[0].id); banner.appendChild(b);
  }
  checkOpen(); setInterval(checkOpen, 60000);

  /* ---------- backup / restore ---------- */
  function backup() {
    const o = { app: 'site-attendance', v: 6, at: new Date().toISOString(), projects, workers, logs, audit: get(K.audit, []), locked: get(K.lock, []), users: get('att_users', []).map(u => ({ id: u.id, n: u.n, ph: u.ph || '' })) };
    downloadBlob(JSON.stringify(o, null, 1), 'attendance-backup-' + today() + '.json', 'application/json');
  }
  function restore(ev) {
    const f = ev.target.files[0]; if (!f) return; const r = new FileReader();
    r.onload = () => {
      try {
        const o = JSON.parse(r.result); if (o.app !== 'site-attendance') throw 0;
        if (!confirm('Merge this backup into the current data? (Nothing is deleted; matching records are updated.)')) return;
        const mergeBy = (a, b, key) => { const m = new Map(a.map(x => [key(x), x])); b.forEach(x => m.set(key(x), x)); return [...m.values()]; };
        localStorage.setItem(PROJECTS_KEY, JSON.stringify(mergeBy(projects, o.projects || [], x => JSON.stringify(x))));
        localStorage.setItem(WORKERS_KEY, JSON.stringify(mergeBy(workers, o.workers || [], x => x.id)));
        localStorage.setItem(LOGS_KEY, JSON.stringify(mergeBy(logs, o.logs || [], x => x.id)));
        const um = mergeBy(get('att_users', []), o.users || [], x => x.id); put('att_users', um); put('att_foremen_list', um.map(u => ({ id: u.id, n: u.n, ph: u.ph || '' })));
        put(K.lock, [...new Set([...get(K.lock, []), ...(o.locked || [])])]); localStorage.removeItem('att_known_ids'); location.reload();
      } catch (e) { alert('That file is not a valid attendance backup.'); }
    };
    r.readAsText(f); ev.target.value = '';
  }

  /* ---------- optional Google Sheets sync (free) ---------- */
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return String(h >>> 0); };
  let timer = null;
  function sync() {
    const url = get(K.url, ''); if (!url || !navigator.onLine) return status();
    clearTimeout(timer); timer = setTimeout(async () => {
      const done = get(K.hashes, {}), todo = logs.filter(l => done[l.id] !== hash(JSON.stringify(l)));
      if (!todo.length) { chip.dataset.s = 'ok'; return status(); }
      chip.dataset.s = 'sending'; status();
      try {
        await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ device: isForeman ? 'foreman' : 'admin', logs: todo }) });
        todo.forEach(l => done[l.id] = hash(JSON.stringify(l))); put(K.hashes, done); chip.dataset.s = 'ok';
      } catch (e) { chip.dataset.s = 'pending'; }
      status();
    }, 2500);
  }

  /* ---------- reports + overtime ---------- */
  function openReports() {
    const m = today().slice(0, 7);
    dlg.innerHTML = `<h3>Reports &amp; Overtime</h3><div class="row"><div><label>From</label><input type="date" id="rFrom" value="${m}-01"></div><div><label>To</label><input type="date" id="rTo" value="${today()}"></div><div><label>Project</label><select id="rP"></select></div><div><label>Foreman</label><select id="rF"></select></div><div><button id="rGo" style="width:auto">Show</button> <button class="btn-sec admin-only" id="rRef" style="width:auto">Refresh from Sheet</button></div></div><div class="scroll" id="rOut"></div><div class="row"><button class="btn-sec" id="rCsv" style="width:auto">Export CSV</button><button class="btn-sec" id="rAud" style="width:auto">View audit trail</button><button class="btn-sec" id="rX" style="width:auto">Close</button></div>`;
    let rows = [];
    const run = () => {
      const f = $('rFrom').value, t = $('rTo').value, ot = get(K.ot, 8), by = {};
      logs.filter(l => l.date >= f && l.date <= t && (!$('rP').value || l.project === $('rP').value) && (!$('rF').value || (l.by || '') === $('rF').value)).forEach(l => {
        const w = by[l.empId] = by[l.empId] || { id: l.empId, name: l.name, days: {}, abs: new Set() };
        if (getEntryStatus(l) === 'absent') w.abs.add(l.date); else w.days[l.date] = (w.days[l.date] || 0) + (calculateDurationSeconds(l) || 0) / 3600;
      });
      rows = Object.values(by).map(w => { const d = Object.values(w.days); const tot = d.reduce((a, b) => a + b, 0), o = d.reduce((a, b) => a + Math.max(0, b - ot), 0); return [w.id, w.name, d.length, w.abs.size, tot.toFixed(2), (tot - o).toFixed(2), o.toFixed(2)]; }).sort((a, b) => b[6] - a[6]);
      $('rOut').innerHTML = '<table><tr><th>ID</th><th>Name</th><th>Days</th><th>Absent</th><th>Hours</th><th>Regular</th><th>OT (&gt;' + ot + 'h/day)</th></tr>' + (rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') || '<tr><td colspan=7>No records in range.</td></tr>') + '</table>';
    };
    const fill = (id, vals) => { const keep = $(id).value; $(id).innerHTML = '<option value="">All</option>' + [...new Set(vals.filter(Boolean))].sort().map(v => '<option>' + esc(v) + '</option>').join(''); $(id).value = keep; };
    const refill = () => { fill('rP', logs.map(l => l.project)); fill('rF', logs.map(l => l.by)); };
    $('rGo').onclick = run; $('rP').onchange = run; $('rF').onchange = run; $('rX').onclick = () => dlg.close(); refill(); run();
    $('rRef').onclick = async () => { $('rOut').textContent = 'Loading from Sheet...'; await pullLogs($('rFrom').value); refill(); run(); };
    if (!isForeman) pullLogs($('rFrom').value).then(n => { if (n) { refill(); run(); } });
    $('rCsv').onclick = () => downloadBlob('\ufeffID,Name,Days,Absent,Hours,Regular,OT\n' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n'), 'report-' + $('rFrom').value + '_' + $('rTo').value + '.csv', 'text/csv');
    $('rAud').onclick = () => { $('rOut').innerHTML = '<table><tr><th>When</th><th>By</th><th>Action</th><th>Detail</th></tr>' + get(K.audit, []).slice(0, 200).map(a => '<tr><td>' + esc(new Date(a.t).toLocaleString()) + '</td><td>' + esc(a.u || '') + '</td><td>' + esc(a.a) + '</td><td>' + esc(a.d) + '</td></tr>').join('') + '</table>'; };
    dlg.showModal();
  }

  /* ---------- settings ---------- */
  function openSettings() {
    const days = get(K.lock, []);
    dlg.innerHTML = `<h3>Settings</h3><div class="row"><div><label>Daily overtime after (hours)</label><input type="number" id="sOt" value="${get(K.ot, 8)}" min="1" step="0.5"></div><div><label>Warn if checked in longer than (hours)</label><input type="number" id="sMax" value="${get(K.max, 12)}" min="1"></div></div>
    <label><input type="checkbox" id="sGps" ${get(K.gps, false) ? 'checked' : ''} style="width:auto;min-height:0"> Stamp GPS location on new punches (asks phone permission)</label>
    <div class="row"><div><label>Google Sheets sync URL (optional, free - see README)</label><input type="url" id="sUrl" value="${esc(get(K.url, ''))}" placeholder="https://script.google.com/macros/s/.../exec"></div></div>
    <div class="admin-only"><button class="btn-sec" id="sUsers" style="width:auto">Manage foremen / users</button></div>
    ${isForeman ? '<div><button class="btn-sec" id="sSw" style="width:auto">Switch user (' + esc(who()) + ')</button></div>' : ''}
    <div class="admin-only"><button class="btn-sec" id="sResend" style="width:auto">Resend all records to Sheet</button> <small>Use after clearing the Logs tab.</small></div>
    <div class="admin-only"><button class="btn-sec" id="sLink" style="width:auto">Copy foreman link</button> <small>One link for foremen: opens in foreman mode with sync already set.</small></div>
    <div class="admin-only"><label>Closed days (tap to reopen)</label><div>${days.slice(-14).map(d => `<button class="btn-mini" data-d="${d}" style="margin:2px">${d}</button>`).join(' ') || '<small>None</small>'}</div></div>
    <p style="font-size:.8rem;color:var(--muted)">iPhone: Share &rarr; Add to Home Screen. Android/Chrome: use the Install App button or browser menu.</p>
    <div class="row"><button id="sSave" style="width:auto">Save</button><button class="btn-sec" id="sX" style="width:auto">Cancel</button></div>`;
    dlg.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { put(K.lock, get(K.lock, []).filter(x => x !== b.dataset.d)); b.remove(); status(); });
    $('sX').onclick = () => dlg.close();
    $('sUsers').onclick = () => { dlg.close(); openUsers(); };
    $('sResend').onclick = () => { put(K.hashes, {}); sync(); alert('Resending all records to the Sheet.'); };
    if ($('sSw')) $('sSw').onclick = () => { put('att_who', ''); put('att_whoid', ''); put('att_whoph', ''); dlg.close(); askWho(); };
    $('sLink').onclick = () => {
      const u = $('sUrl').value.trim(); if (!u) return alert('Paste and save the Google Sheets sync URL first.');
      const link = location.origin + location.pathname.replace(/[^/]*$/, '') + 'foreman.html?sync=' + encodeURIComponent(u);
      (navigator.clipboard ? navigator.clipboard.writeText(link).then(() => alert('Foreman link copied. Send it by WhatsApp or SMS.')) : Promise.reject()).catch(() => prompt('Copy this foreman link:', link));
    };
    $('sSave').onclick = () => { put(K.ot, +$('sOt').value || 8); put(K.max, +$('sMax').value || 12); put(K.gps, $('sGps').checked); put(K.url, $('sUrl').value.trim());
      dlg.close(); getPos(); status(); checkOpen(); sync(); if (!isForeman) { put('att_rdirty', true); pushRoster(); } pull(); };
    dlg.showModal();
  }

  /* ---------- live roster: admin changes reach foreman phones automatically ---------- */
  const RK = { dirty: 'att_roster_dirty', pend: 'att_pending_workers', known: 'att_known_ids' };
  let applying = false, rosterTimer = null, known = new Set(get(RK.known, workers.map(w => w.id)));
  const surl = () => get(K.url, '');
  const postJson = b => fetch(surl(), { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(b) });
  async function pushRoster() {
    if (isForeman || !surl() || !navigator.onLine || !get(RK.dirty, false)) return;
    try { await postJson({ roster: { projects, workers, foremen: get('att_foremen_list', []), ts: Date.now() } }); put(RK.dirty, false); } catch (e) {}
  }
  async function pushPending() {
    if (!isForeman || !surl() || !navigator.onLine) return;
    for (const id of get(RK.pend, [])) {
      const w = workers.find(x => x.id === id);
      try { if (w) await postJson({ addWorker: Object.assign({}, w, { src: 'foreman' }) }); put(RK.pend, get(RK.pend, []).filter(x => x !== id)); } catch (e) {}
    }
  }
  function applyRoster(np, nw) {
    applying = true;
    try {
      const sel = $('projectSelect').value;
      projects = np; workers = nw;
      safeStorageSet(PROJECTS_KEY, JSON.stringify(np)); safeStorageSet(WORKERS_KEY, JSON.stringify(nw));
      known = new Set(nw.map(w => w.id)); put(RK.known, [...known]);
      const ids = known; [...selectedWorkerIds].forEach(i => { if (!ids.has(i)) selectedWorkerIds.delete(i); });
      renderProjects(); renderWorkers(); renderWorkerChecklist();
      if ([...$('projectSelect').options].some(o => o.value === sel)) $('projectSelect').value = sel;
      renderLogs();
    } finally { applying = false; }
  }
  async function pull() {
    if (!surl() || !navigator.onLine) return;
    if (!isForeman && get(RK.dirty, false)) return pushRoster();
    let r; try { r = await (await fetch(surl() + '?action=roster&_=' + Date.now())).json(); } catch (e) { return; }
    if (!r || !r.ts || !Array.isArray(r.workers)) return;           /* nothing published yet */
    if (isForeman && Array.isArray(r.foremen)) { put('att_foremen_list', r.foremen); checkAccess(); askWho(); }
    let np, nw;
    if (isForeman) {
      const pend = get(RK.pend, []);
      nw = r.workers.concat(workers.filter(w => pend.includes(w.id) && !r.workers.some(x => x.id === w.id))); np = r.projects || [];
    } else {
      const add = r.workers.filter(w => w.src === 'foreman' && !workers.some(x => x.id === w.id));
      if (!add.length) return; nw = workers.concat(add); np = projects;
    }
    if (JSON.stringify(nw) === JSON.stringify(workers) && JSON.stringify(np) === JSON.stringify(projects)) return;
    applyRoster(np, nw); showToast(isForeman ? 'Worker & project list updated' : 'New worker added by foreman');
  }
  const prevSet2 = window.safeStorageSet;
  window.safeStorageSet = function (k, v) {
    const res = prevSet2(k, v);
    if (applying || (k !== PROJECTS_KEY && k !== WORKERS_KEY)) return res;
    if (isForeman) {
      if (k === WORKERS_KEY) { const p = get(RK.pend, []); workers.forEach(w => { if (!known.has(w.id)) { known.add(w.id); p.push(w.id); } }); put(RK.pend, p); put(RK.known, [...known]); setTimeout(pushPending, 1500); }
    } else { put(RK.dirty, true); clearTimeout(rosterTimer); rosterTimer = setTimeout(pushRoster, 2000); }
    return res;
  };
  const tick = () => { pull(); pushPending(); pushRoster(); flushDeletes(); pullLogs(); ping(); };
  addEventListener('online', tick); document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  setInterval(tick, 180000); setTimeout(tick, 1500);

  /* ---------- one-time foreman sign-in: every record shows who made it ---------- */
  const who = () => isForeman ? get('att_who', '') || 'Unknown foreman' : 'Admin';
  const wd = document.createElement('dialog'); wd.id = 'pxWho'; document.body.appendChild(wd);
  wd.addEventListener('cancel', e => e.preventDefault());
  const whoChip = document.createElement('span'); whoChip.className = 'px-chip'; whoChip.style.marginLeft = '8px'; chip.after(whoChip);
  function showWho() { whoChip.textContent = isForeman ? 'User: ' + get('att_who', '-') : 'Admin'; }
  function askWho() {
    showWho(); if (!isForeman) return;
    if (!surl()) {   /* iPhone home-screen apps start with empty storage: paste the setup link once */
      wd.dataset.n = 'setup';
      wd.innerHTML = '<h3>Connect to your company list</h3><label>Paste the setup link your admin sent you</label><input type="text" id="wS" placeholder="https://...foreman.html?sync=..."><div class="row"><button id="wGo2" style="width:auto">Connect</button></div>';
      $('wGo2').onclick = () => {
        const v = $('wS').value.trim(); let u = '';
        try { u = new URL(v).searchParams.get('sync') || ''; } catch (e) {}
        if (!u && /^https:\/\/script\.google\.com\//.test(v)) u = v;
        if (!u) return alert('That link has no sync address. Ask your admin to copy the foreman link again.');
        put(K.url, u); wd.close(); tick(); setTimeout(askWho, 2500);
      };
      if (!wd.open) wd.showModal(); return;
    }
    if (get('att_who', '')) return;
    const L = get('att_foremen_list', []), msg = wd.dataset.msg || '';
    if (!wd.open || wd.dataset.n !== hash(JSON.stringify(L)) + msg) {
      wd.dataset.n = hash(JSON.stringify(L)) + msg;
      wd.innerHTML = '<h3>Foreman sign-in</h3>' + (msg ? '<p style="color:#b91c1c">' + esc(msg) + '</p>' : '') + (L.length
        ? '<label>Your ID</label><input type="text" id="wI" autocapitalize="off" autocomplete="off"><label>PIN (if you were given one)</label><input type="password" id="wP" inputmode="numeric">'
        : '<p>No users have been set up yet. Ask your admin, then tap Retry.</p>') + '<div class="row"><button id="wGo" style="width:auto">' + (L.length ? 'Sign in' : 'Retry') + '</button></div>';
      $('wGo').onclick = async () => {
        if (!get('att_foremen_list', []).length) { tick(); return void setTimeout(askWho, 2500); }
        const id = $('wI').value.trim().toLowerCase();
        const find = () => get('att_foremen_list', []).find(x => String(x.id || x.n).trim().toLowerCase() === id);
        let f = find();
        if (!f) { await pull(); f = find(); }   /* the list on this phone may be out of date: refresh once, then retry */
        if (!f) return alert('ID not found. Check the ID with your admin. If the ID was added just now, make sure this phone is online and try again.');
        if (f.ph && hash('pin' + $('wP').value.trim()) !== f.ph) return alert('Wrong PIN.');
        put('att_who', f.n); put('att_whoid', String(f.id || f.n)); put('att_whoph', f.ph || ''); wd.dataset.msg = '';
        wd.close(); showWho(); audit('signed-in', f.n + ' (' + (f.id || f.n) + ')');
      };
    }
    if (!wd.open) wd.showModal();
  }
  function checkAccess() {   /* removed or changed users are signed out when their phone next connects */
    const id = get('att_whoid', ''); if (!isForeman || !id) return;
    const f = get('att_foremen_list', []).find(x => String(x.id || x.n).toLowerCase() === id.toLowerCase());
    if (f && (f.ph || '') === get('att_whoph', '')) return;
    put('att_who', ''); put('att_whoid', ''); put('att_whoph', '');
    wd.dataset.msg = f ? 'Your PIN was changed. Please sign in again.' : 'Your access was removed. Contact your admin.'; wd.dataset.n = '';
  }
  askWho();

  function ping() {   /* lets the admin see who has the app open right now */
    const id = get('att_whoid', ''); if (!isForeman || !id || !surl() || !navigator.onLine || document.hidden) return;
    postJson({ ping: { id, n: get('att_who', ''), t: new Date().toISOString() } }).catch(() => {});
  }
  let presMap = {};
  const statusText = u => {
    const t = presMap[String(u.id).toLowerCase()]; if (!t) return 'Not seen';
    const m = Math.round((Date.now() - new Date(t)) / 60000);
    return m <= 6 ? '<b style="color:#16a34a">Active now</b>' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago';
  };
  async function refreshPresence() {
    if (!surl() || !navigator.onLine) return;
    try { const r = await (await fetch(surl() + '?action=presence&_=' + Date.now())).json(); presMap = {}; (r.users || []).forEach(u => presMap[String(u.id).toLowerCase()] = u.t); if (dlg.open && $('uAdd')) openUsers(true); } catch (e) {}
  }

  /* ---------- admin: manage foremen / users ---------- */
  function saveUsers(a) { put('att_users', a); put('att_foremen_list', a.map(u => ({ id: u.id, n: u.n, ph: u.ph || '' }))); put(RK.dirty, true); pushRoster(); }
  function openUsers(skip) {
    const a = get('att_users', []), st = {};
    logs.forEach(l => { if (!l.by) return; const x = st[l.by] = st[l.by] || { c: 0, d: '' }; x.c++; if (l.date > x.d) x.d = l.date; });
    dlg.innerHTML = '<h3>Foremen / Users: ' + a.length + '</h3><div class="scroll"><table><tr><th>ID</th><th>Name</th><th>Status</th><th>PIN</th><th>Records</th><th>Last active</th><th></th></tr>' +
      (a.map((u, i) => '<tr><td>' + esc(u.id) + '</td><td>' + esc(u.n) + '</td><td>' + statusText(u) + '</td><td>' + (u.ph ? 'Set' : 'None') + '</td><td>' + ((st[u.n] || {}).c || 0) + '</td><td>' + esc((st[u.n] || {}).d || '-') + '</td><td style="white-space:nowrap"><button class="btn-mini" data-p="' + i + '">Reset PIN</button> <button class="btn-mini" data-r="' + i + '">Remove</button></td></tr>').join('') || '<tr><td colspan="7">No users yet. Add one below.</td></tr>') +
      '</table></div><h3 style="margin-top:14px">Add user</h3><div class="row"><div><label>ID</label><input type="text" id="uI"></div><div><label>Name</label><input type="text" id="uN"></div><div><label>PIN (optional)</label><input type="text" id="uP"></div></div><div class="row"><button id="uAdd" style="width:auto">Add user</button><button class="btn-sec" id="uX" style="width:auto">Close</button></div><small>Foremen can only record after signing in with their ID (and PIN). Active now = the app was open on their phone in the last few minutes. A removed user is signed out the next time their phone connects to the internet.</small>';
    $('uX').onclick = () => dlg.close();
    $('uAdd').onclick = () => {
      const id = $('uI').value.trim(), n = $('uN').value.trim(), pin = $('uP').value.trim();
      if (!id || !n) return alert('Enter an ID and a name.');
      if (a.some(u => String(u.id).toLowerCase() === id.toLowerCase())) return alert('That ID already exists.');
      a.push({ id, n, pin, ph: pin ? hash('pin' + pin) : '' }); saveUsers(a); openUsers();
    };
    dlg.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const u = a[+b.dataset.r]; if (confirm('Remove ' + u.n + ' (' + u.id + ')? They will be signed out.')) { a.splice(+b.dataset.r, 1); saveUsers(a); openUsers(); } });
    dlg.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const u = a[+b.dataset.p], p = prompt('New PIN for ' + u.n + ' (leave empty for no PIN):', ''); if (p === null) return; u.pin = p.trim(); u.ph = u.pin ? hash('pin' + u.pin) : ''; saveUsers(a); openUsers(); });
    if (!dlg.open) dlg.showModal();
    if (!skip) refreshPresence();
  }

  /* ---------- one-time repair: "X - X" doubled project names (from an import) ---------- */
  (function fixDoubled() {
    const dd = t => { const m = typeof t === 'string' && t.match(/^([\s\S]+) - \1$/); return m ? m[1] : t; };
    const np = [...new Set(projects.map(dd))];
    const lg = logs.filter(l => dd(l.project) !== l.project);
    const last = safeStorageGet(LAST_PROJ_KEY);
    if (np.length === projects.length && !lg.length && dd(last) === last && projects.every((p, i) => p === np[i])) return;
    projects = np; localStorage.setItem(PROJECTS_KEY, JSON.stringify(np));
    if (lg.length) { logs.forEach(l => { l.project = dd(l.project); }); localStorage.setItem(LOGS_KEY, JSON.stringify(logs)); prev = new Map(logs.map(l => [l.id, JSON.stringify(l)])); }
    if (last) localStorage.setItem(LAST_PROJ_KEY, dd(last));
    renderProjects(); renderLogs(); renderWorkerChecklist();
    if (!isForeman) { put(RK.dirty, true); pushRoster(); }
    sync(); showToast('Project names cleaned up.');
  })();

  /* ---------- admin: pull every foreman's records from the Sheet ---------- */
  const DEL = 'att_deleted_ids';
  function queueDel(id) { const d = get(DEL, []); d.push(String(id)); put(DEL, d); setTimeout(flushDeletes, 2000); }
  async function flushDeletes() {
    const d = get(DEL, []); if (!d.length || !surl() || !navigator.onLine) return;
    try { await postJson({ deleteLogs: d }); put(DEL, []); } catch (e) {}
  }
  const FIELDS = ['date', 'project', 'empId', 'name', 'role', 'status', 'checkIn', 'checkOut', 'remarks', 'by'];
  async function pullLogs(from) {
    if (isForeman || !surl() || !navigator.onLine) return 0;
    from = from || new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
    let r; try { r = await (await fetch(surl() + '?action=logs&from=' + from + '&_=' + Date.now())).json(); } catch (e) { return 0; }
    if (!r || !r.ok || !Array.isArray(r.logs)) return 0;
    const done = get(K.hashes, {}), pendDel = new Set(get(DEL, [])), seen = new Set(r.logs.map(x => String(x.id)));
    let next = logs.slice(), changed = 0;
    r.logs.forEach(x => {
      const id = String(x.id); if (pendDel.has(id)) return;
      const i = next.findIndex(l => l.id === id);
      if (i < 0) {
        const o = { id }; FIELDS.forEach(k => o[k] = x[k]);
        if (x.gps && x.gps.indexOf(',') > 0) { const p = x.gps.split(','); o.gps = { lat: +p[0], lng: +p[1] }; }
        next.unshift(o); done[id] = hash(JSON.stringify(o)); changed++; return;
      }
      const l = next[i]; if (done[id] !== hash(JSON.stringify(l))) return;       /* unsynced local change wins */
      const m = Object.assign({}, l); FIELDS.forEach(k => { if (x[k] !== undefined && !(x[k] === '' && l[k] === undefined)) m[k] = x[k]; });
      if (JSON.stringify(m) !== JSON.stringify(l)) { next[i] = m; done[id] = hash(JSON.stringify(m)); changed++; }
    });
    if (r.logs.length) next = next.filter(l => { const gone = l.date >= from && done[l.id] && !seen.has(String(l.id)); if (gone) { delete done[l.id]; changed++; } return !gone; });
    if (!changed) return 0;
    logs = next; localStorage.setItem(LOGS_KEY, JSON.stringify(logs)); put(K.hashes, done);
    prev = new Map(logs.map(l => [l.id, JSON.stringify(l)])); renderLogs(); checkOpen();
    return changed;
  }
  setTimeout(() => flushDeletes(), 4000);

  status();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
