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
  const isForeman = new URLSearchParams(location.search).get('foreman') === '1';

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
  #pxDlg{border:1px solid var(--border);border-radius:12px;padding:18px;max-width:760px;width:94vw;background:var(--card);color:var(--text)}
  #pxDlg::backdrop{background:rgba(15,23,42,.55)} #pxDlg h3{margin:0 0 10px}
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
  mk('Reports', openReports); mk('Backup', backup); mk('Restore', () => $('pxRestore').click(), 'admin-only');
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
    const d = today(), l = get(K.lock, []);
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
  function audit(a, d) { const t = get(K.audit, []); t.unshift({ t: new Date().toISOString(), a, d }); put(K.audit, t.slice(0, 1500)); }
  const origSet = window.safeStorageSet;
  window.safeStorageSet = function (k, v) {
    if (k === LOGS_KEY) {
      if (pos) logs.forEach(l => { if (!prev.has(l.id) && !l.gps) l.gps = pos; });
      v = JSON.stringify(logs); const cur = new Map(logs.map(l => [l.id, JSON.stringify(l)]));
      cur.forEach((s, id) => { const l = logs.find(x => x.id === id), lab = l.name + ' @ ' + l.project + ' ' + l.date; if (!prev.has(id)) audit('added', lab); else if (prev.get(id) !== s) audit('edited', lab); });
      prev.forEach((s, id) => { if (!cur.has(id)) { const o = JSON.parse(s); audit('deleted', o.name + ' @ ' + o.project + ' ' + o.date); } });
      prev = cur; const r = origSet(k, v); sync(); return r;
    }
    return origSet(k, v);
  };

  /* ---------- open-shift warning ---------- */
  function checkOpen() {
    const max = get(K.max, 12), now = new Date(), d = today();
    const bad = logs.filter(l => getEntryStatus(l) === 'active' && (l.date < d || (now - new Date(l.date + 'T' + l.checkIn)) / 36e5 > max));
    banner.style.display = bad.length ? 'block' : 'none';
    if (!bad.length) return;
    banner.innerHTML = '&#9888; ' + bad.length + ' worker(s) still checked in (' + esc(bad.slice(0, 3).map(l => l.name).join(', ')) + (bad.length > 3 ? '...' : '') + '). Forgotten check-out?';
    const b = document.createElement('button'); b.textContent = 'Fix first'; b.onclick = () => openEditModal(bad[0].id); banner.appendChild(b);
  }
  checkOpen(); setInterval(checkOpen, 60000);

  /* ---------- backup / restore ---------- */
  function backup() {
    const o = { app: 'site-attendance', v: 6, at: new Date().toISOString(), projects, workers, logs, audit: get(K.audit, []), locked: get(K.lock, []) };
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
        put(K.lock, [...new Set([...get(K.lock, []), ...(o.locked || [])])]); location.reload();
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
    dlg.innerHTML = `<h3>Reports &amp; Overtime</h3><div class="row"><div><label>From</label><input type="date" id="rFrom" value="${m}-01"></div><div><label>To</label><input type="date" id="rTo" value="${today()}"></div><div><button id="rGo">Show</button></div></div><div class="scroll" id="rOut"></div><div class="row"><button class="btn-sec" id="rCsv" style="width:auto">Export CSV</button><button class="btn-sec" id="rAud" style="width:auto">View audit trail</button><button class="btn-sec" id="rX" style="width:auto">Close</button></div>`;
    let rows = [];
    const run = () => {
      const f = $('rFrom').value, t = $('rTo').value, ot = get(K.ot, 8), by = {};
      logs.filter(l => l.date >= f && l.date <= t).forEach(l => {
        const w = by[l.empId] = by[l.empId] || { id: l.empId, name: l.name, days: {}, abs: new Set() };
        if (getEntryStatus(l) === 'absent') w.abs.add(l.date); else w.days[l.date] = (w.days[l.date] || 0) + (calculateDurationSeconds(l) || 0) / 3600;
      });
      rows = Object.values(by).map(w => { const d = Object.values(w.days); const tot = d.reduce((a, b) => a + b, 0), o = d.reduce((a, b) => a + Math.max(0, b - ot), 0); return [w.id, w.name, d.length, w.abs.size, tot.toFixed(2), (tot - o).toFixed(2), o.toFixed(2)]; }).sort((a, b) => b[6] - a[6]);
      $('rOut').innerHTML = '<table><tr><th>ID</th><th>Name</th><th>Days</th><th>Absent</th><th>Hours</th><th>Regular</th><th>OT (&gt;' + ot + 'h/day)</th></tr>' + (rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') || '<tr><td colspan=7>No records in range.</td></tr>') + '</table>';
    };
    $('rGo').onclick = run; $('rX').onclick = () => dlg.close(); run();
    $('rCsv').onclick = () => downloadBlob('\ufeffID,Name,Days,Absent,Hours,Regular,OT\n' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n'), 'report-' + $('rFrom').value + '_' + $('rTo').value + '.csv', 'text/csv');
    $('rAud').onclick = () => { $('rOut').innerHTML = '<table><tr><th>When</th><th>Action</th><th>Detail</th></tr>' + get(K.audit, []).slice(0, 200).map(a => '<tr><td>' + esc(new Date(a.t).toLocaleString()) + '</td><td>' + esc(a.a) + '</td><td>' + esc(a.d) + '</td></tr>').join('') + '</table>'; };
    dlg.showModal();
  }

  /* ---------- settings ---------- */
  function openSettings() {
    const days = get(K.lock, []);
    dlg.innerHTML = `<h3>Settings</h3><div class="row"><div><label>Daily overtime after (hours)</label><input type="number" id="sOt" value="${get(K.ot, 8)}" min="1" step="0.5"></div><div><label>Warn if checked in longer than (hours)</label><input type="number" id="sMax" value="${get(K.max, 12)}" min="1"></div></div>
    <label><input type="checkbox" id="sGps" ${get(K.gps, false) ? 'checked' : ''} style="width:auto;min-height:0"> Stamp GPS location on new punches (asks phone permission)</label>
    <div class="row"><div><label>Google Sheets sync URL (optional, free - see README)</label><input type="url" id="sUrl" value="${esc(get(K.url, ''))}" placeholder="https://script.google.com/macros/s/.../exec"></div></div>
    <div class="admin-only"><label>Closed days (tap to reopen)</label><div>${days.slice(-14).map(d => `<button class="btn-mini" data-d="${d}" style="margin:2px">${d}</button>`).join(' ') || '<small>None</small>'}</div></div>
    <p style="font-size:.8rem;color:var(--muted)">iPhone: Share &rarr; Add to Home Screen. Android/Chrome: use the Install App button or browser menu.</p>
    <div class="row"><button id="sSave" style="width:auto">Save</button><button class="btn-sec" id="sX" style="width:auto">Cancel</button></div>`;
    dlg.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { put(K.lock, get(K.lock, []).filter(x => x !== b.dataset.d)); b.remove(); status(); });
    $('sX').onclick = () => dlg.close();
    $('sSave').onclick = () => { put(K.ot, +$('sOt').value || 8); put(K.max, +$('sMax').value || 12); put(K.gps, $('sGps').checked); put(K.url, $('sUrl').value.trim()); dlg.close(); getPos(); status(); checkOpen(); sync(); };
    dlg.showModal();
  }

  status();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
