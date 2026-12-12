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


  /* ---------- styles: maroon + cream theme, bottom action bar, dark mode ---------- */
  const st = document.createElement('style');
  const DARK = `
  &{--bg:#150b0e;--card:#211419;--text:#f1ead7;--muted:#b8a8ab;--border:#3d2b31;--surface-soft:#1a0f13;--primary:#8f1f38;--primary-hover:#a6263f;--secondary:#6b5c60;--tint-sel:#3a1822;--tint-act:#16301f;--success:#2e9a62}
  input[type=text],input[type=date],input[type=time],input[type=number],input[type=url],input[type=password],select,textarea{background:#1a0f13;color:var(--text)}
  header h1,.card h2,.kpi-value,#pxDlg h3,#pxWho h3{color:#f1ead7}
  table,th,td{color:var(--text)} th{background:#1a0f13!important} td{border-color:var(--border)!important}
  button.btn-mini{background:#3a2830;color:#f1ead7}
  #pxMenuBtn,#pxUndo button{background:var(--cream);color:#5a1121}
  #pxBanner{background:#3b2a0c;color:#f6dfa8;border-color:#7a5a1c}
`;
  const dk = pre => DARK.replace(/(^|\})\s*([^{}]+)\{/g, (m, a, sel) => a + sel.split(',').map(x => x.trim() === '&' ? pre : pre + ' ' + x.trim()).join(',') + '{');
  st.textContent = `
  button[onclick*="downloadForemanHTML"]{display:none!important}
  :root{--bg:#f7f3ea;--card:#fffdf8;--primary:#5a1121;--primary-hover:#3d0b17;--success:#1f7a4a;--success-hover:#17613a;--warning:#a8620a;--warning-hover:#8a5008;--danger:#b3261e;--danger-hover:#8f1e18;--secondary:#5f5457;--secondary-hover:#463c3f;--accent:#8a2a3c;--accent-hover:#6e2130;--teal:#2f6f73;--teal-hover:#255a5d;--text:#241a1c;--muted:#6f6366;--border:#e0d6c0;--surface-soft:#faf6ec;--cream:#f1ead7;--tint-sel:#f6e3e7;--tint-act:#e8f4ec;--radius:14px}
  header>div:first-child{flex:1 1 0;min-width:0}
  #pxMenuBtn{flex:none}
  header .clock{font-size:.76rem}
  .kpi-strip{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important}
  .kpi-card{padding:10px 12px!important}
  .kpi-sub{display:none}
  @media (min-width:700px){.kpi-strip{grid-template-columns:repeat(4,minmax(0,1fr))!important}.kpi-sub{display:block}}
  .actions-row.none button{opacity:.78!important}
  html,body{max-width:100%;overflow-x:hidden}
  select{max-width:calc(100vw - 56px)!important;text-overflow:ellipsis}
  .card div,.card label{min-width:0}
  .tags-wrap>*{max-width:100%;overflow-wrap:anywhere}
  .table-wrap{max-width:100%}
  *{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
  body{background:var(--bg);color:var(--text);font-variant-numeric:tabular-nums;-webkit-tap-highlight-color:transparent;padding-top:calc(14px + env(safe-area-inset-top));padding-bottom:calc(104px + env(safe-area-inset-bottom))}
  :focus-visible{outline:3px solid #c9788a;outline-offset:2px}
  @media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
  header{position:relative;background:var(--primary);color:var(--cream);border:0;border-radius:var(--radius);padding:12px 14px;gap:10px;box-shadow:0 8px 22px rgba(58,10,22,.22)}
  .brand-title{display:grid;grid-template-columns:40px minmax(0,1fr);align-items:center;column-gap:10px;row-gap:4px}
  .brand-title img{width:40px;height:40px;border-radius:10px;grid-row:1/3}
  .brand-title .mode-badge{justify-self:start}
  .px-chip{white-space:nowrap;display:inline-block;margin-top:4px}
  header h1{color:var(--cream);font-size:1.1rem;font-weight:800;letter-spacing:-.01em;margin:0}
  header .clock{color:rgba(241,234,215,.78);display:inline-block;font-size:.82rem;margin-top:4px}
  header .mode-badge{background:rgba(241,234,215,.16);color:var(--cream);border:0}
  #pxMenuBtn{width:auto;min-height:42px;padding:0 16px;background:var(--cream);color:var(--primary);border:0;font-weight:800}
  .header-actions{display:none!important}
  body.px-menu-open .header-actions{display:grid!important;grid-template-columns:1fr 1fr;gap:8px;position:absolute;left:0;right:0;top:calc(100% + 8px);z-index:60;background:var(--card);border:1px solid var(--border);border-radius:16px;padding:12px;box-shadow:0 18px 40px rgba(36,26,28,.28)}
  .header-actions button{width:100%;margin:0;justify-content:center}
  .px-scrim{display:none}body.px-menu-open .px-scrim{display:block;position:fixed;inset:0;background:rgba(36,26,28,.45);z-index:55}
  .kpi-card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius)}
  .kpi-value{color:var(--primary)}
  .card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);box-shadow:0 1px 2px rgba(36,26,28,.04),0 10px 26px rgba(36,26,28,.05)}
  .card h2{color:var(--primary)}
  button{border-radius:12px;font-weight:700;min-height:46px}
  .btn-mini{min-height:36px;border-radius:9px}
  input,select,textarea{border-radius:12px;border:1.5px solid var(--border);min-height:46px;font-size:16px;background:var(--card);color:var(--text)}
  .multi-select-box{border-radius:var(--radius);border:1.5px solid var(--border);background:var(--card)}
  .worker-checklist{max-height:min(58vh,560px)}
  .worker-item{min-height:60px;padding:10px 14px;border-radius:12px;margin:6px;border:1.5px solid var(--border);gap:14px;background:var(--card)}
  .worker-item input[type=checkbox]{width:24px;height:24px;min-height:0;accent-color:var(--primary);flex:none}
  .worker-item.checked{background:var(--tint-sel);border-color:var(--primary)}
  .worker-item.active-on-site{background:var(--tint-act);border-left:6px solid var(--success)}
  .worker-item.active-on-site.checked{background:var(--tint-sel);border-color:var(--primary);border-left:6px solid var(--success)}
  .worker-item-name{font-size:1.02rem;font-weight:750;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere}
  .active-dot{color:var(--success);font-weight:800}
  .selected-pill{background:var(--primary);color:var(--cream)}
  .actions-row{position:fixed;left:0;right:0;bottom:0;z-index:40;margin:0;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:var(--card);border-top:1px solid var(--border);box-shadow:0 -10px 30px rgba(36,26,28,.14)}
  .actions-row button{flex:none;min-height:58px;padding:6px 4px;font-size:.82rem;line-height:1.15;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-transform:none}
  .actions-row button .pxn{font-size:.72rem;font-weight:600;opacity:.9;min-height:.9em}
  .toast{bottom:calc(176px + env(safe-area-inset-bottom))!important}
  #pxProg{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 4px}
  #pxProg span{display:inline-flex;align-items:baseline;gap:6px;padding:7px 12px;border-radius:999px;font-size:.82rem;font-weight:600;background:var(--surface-soft);border:1px solid var(--border)}
  #pxProg b{font-size:1.05rem}
  #pxProg .in{background:var(--tint-act);color:var(--success);border-color:transparent}
  #pxProg .ab{color:var(--danger)}
  #pxUndo{position:fixed;left:12px;right:12px;bottom:calc(112px + env(safe-area-inset-bottom));z-index:45;display:none;align-items:center;justify-content:space-between;gap:12px;background:var(--primary);color:var(--cream);border-radius:14px;padding:10px 12px 10px 16px;box-shadow:0 12px 28px rgba(58,10,22,.35);font-weight:600}
  #pxUndo button{width:auto;min-height:40px;padding:0 18px;background:var(--cream);color:var(--primary);border:0}
  #pxBanner{display:none;background:#fdf0cf;color:#6b3f06;border:1px solid #e3b24a;border-radius:12px;padding:10px 14px;margin-bottom:12px;font-weight:600;font-size:.9rem}
  .pxlist{max-height:34vh;overflow:auto;margin-top:8px}.pxrow{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #e3b24a}.pxrow small{display:block;font-weight:500;opacity:.85}
  #pxBanner button{width:auto;display:inline-block;margin-left:8px;padding:5px 10px;font-size:.8rem;min-height:36px}
  .px-chip{font-size:.72rem;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(241,234,215,.18);color:var(--cream)}
  .px-chip.ok{background:#bfe8cf;color:#14502f}.px-chip.warn{background:#ffd9d4;color:#8a1b13}
  #pxDlg,#pxWho{border:1px solid var(--border);border-radius:16px;padding:18px;max-width:760px;width:94vw;background:var(--card);color:var(--text)}
  #pxDlg::backdrop,#pxWho::backdrop{background:rgba(36,26,28,.55)} #pxDlg h3,#pxWho h3{margin:0 0 10px;color:var(--primary)}
  #pxDlg table{width:100%;border-collapse:collapse;font-size:.85rem} #pxDlg th,#pxDlg td{padding:6px 8px;border-bottom:1px solid var(--border);text-align:left}
  #pxDlg .row{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;align-items:flex-end} #pxDlg .row>div{flex:1;min-width:140px}
  #pxDlg .scroll{max-height:45vh;overflow:auto}
` + '@media (prefers-color-scheme:dark){' + dk('html:not([data-theme=light])') + '}' + dk('html[data-theme=dark]');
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
    const open0 = get(K.lock, []);
    let guess = today();
    if (isForeman) { const mine = [...new Set(logs.filter(x => x.by === get('att_who', '')).map(x => x.date))].sort().reverse(); guess = mine.find(x => !open0.includes(x)) || today(); }   /* his latest date that is still open */
    else if (new Date().getHours() < 12) guess = ydayStr();                                                                                           /* morning: you are usually closing yesterday's shift */
    const sel = prompt('Which date do you want to close or reopen?\n\nDay shift: today\u2019s date.\nNight shift: the date the shift STARTED, after the last worker has checked out.', guess);
    if (sel === null) return;
    const d = sel.trim(), l = get(K.lock, []);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return alert('Use the format YYYY-MM-DD.');
    if (l.includes(d)) {
      if (isForeman) return alert('Only the admin copy can reopen a closed day.');
      if (confirm('Reopen ' + d + '?')) put(K.lock, l.filter(x => x !== d));
    } else {
      const open = logs.filter(x => x.date === d && getEntryStatus(x) === 'active').length;
      if (confirm((open ? open + ' worker(s) are still checked in on ' + d + '. They can still be checked out later, but nothing else on this date can be changed.\n\n' : '') + 'Close ' + d + '? Records for this date will be locked.')) { l.push(d); put(K.lock, l); audit('day-closed', d); }
    }
    status();
  }
  const ydayStr = () => { const d = new Date(Date.now() - 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const canEditLog = l => !isForeman || (!!l.by && l.by === get('att_who', '') && (l.date === today() || l.date === ydayStr()) && !isLocked(l.date));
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
    return origSet(k, v);
  };

  /* ---------- open-shift warning ---------- */
  function checkOpen() {
    const max = get(K.max, 12), now = new Date(), d = today();
    const bad = logs.filter(l => getEntryStatus(l) === 'active' && (now - new Date(l.date + 'T' + l.checkIn)) / 36e5 > max);
    banner.style.display = bad.length ? 'block' : 'none';
    if (!bad.length) return;
    const hrs = l => Math.round((now - new Date(l.date + 'T' + l.checkIn)) / 36e5);
    banner.innerHTML = '<div>&#9888; ' + bad.length + ' worker(s) still checked in for more than ' + max + ' hours. Tap <b>Fix</b> next to the right person.</div><div class="pxlist">' +
      bad.map(l => '<div class="pxrow"><span>' + esc(l.name) + '<small>' + esc(l.project) + ' &middot; in ' + esc(String(l.checkIn).slice(0, 5)) + ' on ' + esc(l.date) + ' (' + hrs(l) + ' h ago)</small></span><button type="button" data-fx="' + esc(l.id) + '">Fix</button></div>').join('') + '</div>';
    banner.querySelectorAll('[data-fx]').forEach(b => { b.onclick = () => openEditModal(b.dataset.fx); });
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
    <div class="admin-only"><button class="btn-sec" id="sClean" style="width:auto">Free up space</button> <small>Removes old records from this phone only, and only ones already saved in the Sheet.</small></div>
    <div class="admin-only"><button class="btn-sec" id="sResend" style="width:auto">Resend all records to Sheet</button> <small>Use after clearing the Logs tab.</small></div>
    <div class="admin-only"><button class="btn-sec" id="sLinkM" style="width:auto">Copy manager link</button> <small>Read-only dashboard for your manager. Needs the manager key from Code.gs.</small></div>
    <div class="admin-only"><button class="btn-sec" id="sLink" style="width:auto">Copy foreman link</button> <small>One link for foremen: opens in foreman mode with sync already set.</small></div>
    <div class="admin-only"><label>Closed days (tap to reopen)</label><div>${days.slice(-14).map(d => `<button class="btn-mini" data-d="${d}" style="margin:2px">${d}</button>`).join(' ') || '<small>None</small>'}</div></div>
    <p style="font-size:.8rem;color:var(--muted)">iPhone: Share &rarr; Add to Home Screen. Android/Chrome: use the Install App button or browser menu.</p>
    <div class="row"><button id="sSave" style="width:auto">Save</button><button class="btn-sec" id="sX" style="width:auto">Cancel</button></div>`;
    dlg.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { put(K.lock, get(K.lock, []).filter(x => x !== b.dataset.d)); b.remove(); status(); });
    $('sX').onclick = () => dlg.close();
    $('sUsers').onclick = () => { dlg.close(); openUsers(); };
    $('sClean').onclick = () => {
      const dd = +prompt('Remove records older than how many days from THIS phone? (They stay in the Google Sheet.)', '60'); if (!dd || dd < 7) return;
      const d0 = new Date(Date.now() - dd * 864e5), cut = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0'), conf = get('att_confirmed', {});
      const keep = logs.filter(l => !(l.date < cut && conf[l.id])), n = logs.length - keep.length;
      logs = keep; localStorage.setItem(LOGS_KEY, JSON.stringify(logs)); put('att_keep_from', cut);
      prev = new Map(logs.map(l => [l.id, JSON.stringify(l)])); renderLogs(); checkStorage(); alert(n + ' old records removed from this phone. They are still in the Google Sheet.');
    };
    $('sResend').onclick = () => { put(K.hashes, {}); sync(); alert('Resending all records to the Sheet.'); };
    if ($('sSw')) $('sSw').onclick = () => { put('att_who', ''); put('att_whoid', ''); put('att_whoph', ''); dlg.close(); askWho(); };
    $('sLinkM').onclick = () => {
      const u = $('sUrl').value.trim(); if (!u) return alert('Paste and save the Google Sheets sync URL first.');
      const k = prompt('Manager key (the same private word you put in MANAGER_KEY in Code.gs):', get('att_mgr_key', '')); if (!k) return;
      put('att_mgr_key', k.trim());
      const link = location.origin + location.pathname.replace(/[^/]*$/, '') + 'manager.html?sync=' + encodeURIComponent(u) + '&key=' + encodeURIComponent(k.trim());
      (navigator.clipboard ? navigator.clipboard.writeText(link).then(() => alert('Manager link copied. Send it to your manager.')) : Promise.reject()).catch(() => prompt('Copy this manager link:', link));
    };
    $('sLink').onclick = () => {
      const u = $('sUrl').value.trim(); if (!u) return alert('Paste and save the Google Sheets sync URL first.');
      const link = location.origin + location.pathname.replace(/[^/]*$/, '') + 'foreman.html?sync=' + encodeURIComponent(u);
      (navigator.clipboard ? navigator.clipboard.writeText(link).then(() => alert('Foreman link copied. Send it by WhatsApp or SMS.')) : Promise.reject()).catch(() => prompt('Copy this foreman link:', link));
    };
    $('sSave').onclick = () => { put(K.ot, +$('sOt').value || 8); put(K.max, +$('sMax').value || 12); put(K.gps, $('sGps').checked); put(K.url, $('sUrl').value.trim());
      dlg.close(); getPos(); status(); checkOpen(); sync(); if (isForeman) pull(); else { put(RK.dirty, true); pushRoster(); } };
    dlg.showModal();
  }

  /* ---------- live roster: admin changes reach foreman phones automatically ---------- */
  const RK = { dirty: 'att_roster_dirty', pend: 'att_pending_workers', known: 'att_known_ids' };
  let applying = false, rosterTimer = null, known = new Set(get(RK.known, workers.map(w => w.id)));
  const surl = () => get(K.url, '');
  const postJson = b => fetch(surl(), { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(b) });
  async function pushRoster() {
    if (isForeman || !surl() || !navigator.onLine || !get(RK.dirty, false)) return;
    const ts = Date.now();
    try {
      await postJson({ roster: { projects, workers, foremen: get('att_foremen_list', []), ts } });
      await new Promise(r => setTimeout(r, 1500));
      const r = await (await fetch(surl() + '?action=roster&_=' + Date.now())).json();   /* read back: only then is it really saved */
      if (r && r.ts >= ts) put(RK.dirty, false);
    } catch (e) {}
  }
  async function pushPending() {
    if (!isForeman || !surl() || !navigator.onLine) return;
    for (const id of get(RK.pend, [])) {
      const w = workers.find(x => x.id === id);
      if (!w) { put(RK.pend, get(RK.pend, []).filter(x => x !== id)); continue; }
      try { await postJson({ addWorker: Object.assign({}, w, { src: 'foreman' }) }); } catch (e) {}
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
      const pend = get(RK.pend, []).filter(id => !r.workers.some(x => x.id === id)); put(RK.pend, pend);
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
      if (k === WORKERS_KEY) { const p = get(RK.pend, []); let fmSet = false; workers.forEach(w => { if (!known.has(w.id)) { known.add(w.id); p.push(w.id); if (!w.fm) { w.fm = get('att_whoid', ''); fmSet = true; } } }); if (fmSet) localStorage.setItem(WORKERS_KEY, JSON.stringify(workers)); put(RK.pend, p); put(RK.known, [...known]); setTimeout(pushPending, 1500); }
    } else { put(RK.dirty, true); clearTimeout(rosterTimer); rosterTimer = setTimeout(pushRoster, 2000); }
    return res;
  };
  const tick = () => { sync(); pull(); pushPending(); pushRoster(); flushDeletes(); pullLogs(); ping(); checkStorage(); };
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
        wd.close(); showWho(); audit('signed-in', f.n + ' (' + (f.id || f.n) + ')'); renderWorkerChecklist(); ping(); sync();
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
    dlg.innerHTML = '<h3>Foremen / Users: ' + a.length + '</h3><div class="scroll"><table><tr><th>ID</th><th>Name</th><th>Status</th><th>PIN</th><th>Workers</th><th>Records</th><th>Last active</th><th></th></tr>' +
      (a.map((u, i) => '<tr><td>' + esc(u.id) + '</td><td>' + esc(u.n) + '</td><td>' + statusText(u) + '</td><td>' + (u.ph ? 'Set' : 'None') + '</td><td>' + workers.filter(w => String(w.fm || '').toLowerCase() === String(u.id).toLowerCase()).length + '</td><td>' + ((st[u.n] || {}).c || 0) + '</td><td>' + esc((st[u.n] || {}).d || '-') + '</td><td style="white-space:nowrap"><button class="btn-mini" data-p="' + i + '">Reset PIN</button> <button class="btn-mini" data-r="' + i + '">Remove</button></td></tr>').join('') || '<tr><td colspan="8">No users yet. Add one below.</td></tr>') +
      '</table></div><h3 style="margin-top:14px">Add user</h3><div class="row"><div><label>ID</label><input type="text" id="uI"></div><div><label>Name</label><input type="text" id="uN"></div><div><label>PIN (optional)</label><input type="text" id="uP"></div></div><div class="row"><button id="uAdd" style="width:auto">Add user</button><button class="btn-sec" id="uAs" style="width:auto">Assign workers</button><button class="btn-sec" id="uX" style="width:auto">Close</button></div><small>Foremen can only record after signing in with their ID (and PIN). Active now = the app was open on their phone in the last few minutes. A removed user is signed out the next time their phone connects to the internet.</small>';
    $('uX').onclick = () => dlg.close(); $('uAs').onclick = openAssign;
    $('uAdd').onclick = () => {
      const id = $('uI').value.trim(), n = $('uN').value.trim(), pin = $('uP').value.trim();
      if (!id || !n) return alert('Enter an ID and a name.');
      if (a.some(u => String(u.id).toLowerCase() === id.toLowerCase())) return alert('That ID already exists.');
      a.push({ id, n, pin, ph: pin ? hash('pin' + pin) : '' }); saveUsers(a); openUsers();
    };
    dlg.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const u = a[+b.dataset.r]; if (confirm('Remove ' + u.n + ' (' + u.id + ')? They will be signed out.')) { workers.forEach(w => { if (String(w.fm || '').toLowerCase() === String(u.id).toLowerCase()) delete w.fm; }); safeStorageSet(WORKERS_KEY, JSON.stringify(workers)); a.splice(+b.dataset.r, 1); saveUsers(a); openUsers(); } });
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
    const me = isForeman ? get('att_who', '') : '';
    if (!surl() || !navigator.onLine || (isForeman && !me)) return 0;
    const def = new Date(Date.now() - (isForeman ? 3 : 90) * 864e5).toISOString().slice(0, 10), keep = get('att_keep_from', '');
    from = from || (keep > def ? keep : def);
    let r; try { r = await (await fetch(surl() + '?action=logs&from=' + from + '&_=' + Date.now())).json(); } catch (e) { return 0; }
    if (!r || !r.ok || !Array.isArray(r.logs)) return 0;
    const done = get(K.hashes, {}), conf = get('att_confirmed', {}), pendDel = new Set(get(DEL, [])), rl = isForeman ? r.logs.filter(x => x.by === me) : r.logs, seen = new Set(rl.map(x => String(x.id)));   /* a foreman only takes back his own records */
    let next = logs.slice(), changed = 0, resend = false;
    rl.forEach(x => {
      const id = String(x.id); if (pendDel.has(id)) return;
      conf[id] = 1;                                                        /* seen in the Sheet: now it is safe to treat a later absence as a deletion */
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
    const delOK = r.logs.length > 0;
    next = next.filter(l => {
      if (l.date < from || seen.has(String(l.id)) || !done[l.id] || (isForeman && l.by !== me)) return true;
      if (conf[l.id] && delOK) { delete done[l.id]; delete conf[l.id]; changed++; return false; }   /* was in the Sheet, now gone: deleted elsewhere */
      delete done[l.id]; resend = true; return true;                                                /* marked sent but never seen in the Sheet: send again */
    });
    const ids = new Set(next.map(l => l.id)); Object.keys(conf).forEach(k => { if (!ids.has(k)) delete conf[k]; });
    put(K.hashes, done); put('att_confirmed', conf);
    if (resend) sync();
    if (!changed) return 0;
    logs = next; localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
    prev = new Map(logs.map(l => [l.id, JSON.stringify(l)])); renderLogs(); checkOpen(); renderWorkerChecklist();
    return changed;
  }
  setTimeout(() => flushDeletes(), 4000);

  /* ---------- each foreman sees his own workers ---------- */
  let showAll = get('att_showall', false);
  const origVis = window.getVisibleWorkers;
  window.getVisibleWorkers = function () {
    const all = origVis.apply(this, arguments), me = get('att_whoid', '').toLowerCase();
    if (!isForeman || showAll || !workers.some(w => w.fm)) return all;      /* nobody assigned yet: show everyone */
    return me ? all.filter(w => String(w.fm || '').toLowerCase() === me) : [];   /* nobody signed in: show nothing */
  };
  const tbar = document.querySelector('.multi-select-toolbar');
  if (isForeman && tbar) {
    const lab = document.createElement('label'); lab.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:.85rem;white-space:nowrap';
    lab.innerHTML = '<input type="checkbox" id="pxAll" style="width:auto;min-height:0"> Show all workers'; tbar.appendChild(lab);
    $('pxAll').checked = showAll; $('pxAll').onchange = () => { showAll = $('pxAll').checked; put('att_showall', showAll); renderWorkerChecklist(); };
  }
  /* checked-in workers stay on top, with small section headings */
  const origRC = window.renderWorkerChecklist;
  window.renderWorkerChecklist = function () {
    origRC.apply(this, arguments);
    const c = $('workerChecklist'); if (!c) return;
    const act = c.querySelectorAll('.worker-item.active-on-site'), all = c.querySelectorAll('.worker-item');
    if (!act.length) return;
    const hdr = t => { const d = document.createElement('div'); d.style.cssText = 'font-size:.72rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);padding:6px 4px 2px'; d.textContent = t; return d; };
    c.insertBefore(hdr('Checked in here (' + act.length + ')'), act[0]);
    if (all.length > act.length) c.insertBefore(hdr('Not checked in (' + (all.length - act.length) + ')'), all[act.length]);
  };
  /* the selected project stays selected until the foreman changes it */
  document.addEventListener('change', e => { if (e.target && e.target.id === 'projectSelect' && e.target.value) put('att_sel_project', e.target.value); });
  const origRP = window.renderProjects;
  window.renderProjects = function () {
    origRP.apply(this, arguments);
    const sp = $('projectSelect'), v = get('att_sel_project', '');
    if (v && sp.value !== v && [...sp.options].some(o => o.value === v)) { sp.value = v; safeStorageSet(LAST_PROJ_KEY, v); renderWorkerChecklist(); }
  };
  window.renderProjects(); renderWorkerChecklist();

  /* ---------- admin: assign workers to foremen ---------- */
  function openAssign() {
    const us = get('att_users', []); if (!us.length) return alert('Add a user first.');
    const chosen = new Set(), nameOf = id => (us.find(u => String(u.id).toLowerCase() === String(id).toLowerCase()) || {}).n;
    dlg.innerHTML = '<h3>Assign workers to a foreman</h3><div class="row"><div><label>Foreman</label><select id="aF">' + us.map(u => '<option value="' + esc(u.id) + '">' + esc(u.n) + ' (' + esc(u.id) + ')</option>').join('') + '</select></div><div><label>Search workers</label><input type="text" id="aQ" placeholder="ID, name or role"></div></div><div class="scroll" id="aL"></div><div class="row"><button id="aGo" style="width:auto">Assign ticked workers</button><button class="btn-sec" id="aNo" style="width:auto">Remove assignment</button><button class="btn-sec" id="aBk" style="width:auto">Back</button></div>';
    const draw = () => {
      const q = $('aQ').value.trim().toLowerCase(), list = workers.filter(w => !q || (w.id + ' ' + w.name + ' ' + w.role).toLowerCase().includes(q)).slice(0, 200);
      $('aL').innerHTML = '<table><tr><th></th><th>ID</th><th>Name</th><th>Role</th><th>Foreman</th></tr>' + list.map(w => '<tr><td><input type="checkbox" data-w="' + esc(w.id) + '"' + (chosen.has(w.id) ? ' checked' : '') + ' style="width:auto;min-height:0"></td><td>' + esc(w.id) + '</td><td>' + esc(w.name) + '</td><td>' + esc(w.role) + '</td><td>' + esc(w.fm ? (nameOf(w.fm) || w.fm) : '-') + '</td></tr>').join('') + '</table>' + (workers.length > 200 && !q ? '<small>Showing 200 of ' + workers.length + '. Use search to find others.</small>' : '');
      $('aL').querySelectorAll('[data-w]').forEach(b => b.onchange = () => { if (b.checked) chosen.add(b.dataset.w); else chosen.delete(b.dataset.w); });
    };
    const apply = fm => {
      if (!chosen.size) return alert('Tick at least one worker.');
      workers.forEach(w => { if (chosen.has(w.id)) { if (fm) w.fm = fm; else delete w.fm; } });
      safeStorageSet(WORKERS_KEY, JSON.stringify(workers)); chosen.clear(); draw(); showToast('Assignment saved.');
    };
    $('aQ').oninput = draw; $('aGo').onclick = () => apply($('aF').value); $('aNo').onclick = () => apply(''); $('aBk').onclick = () => openUsers();
    draw(); if (!dlg.open) dlg.showModal();
  }

  /* ---------- UI: menu, bottom action bar, progress line, undo ---------- */
  const hdr = document.querySelector('header');
  const logo = document.createElement('img'); logo.src = 'icon-192.png'; logo.alt = ''; document.querySelector('.brand-title').prepend(logo);
  const mb = document.createElement('button'); mb.id = 'pxMenuBtn'; mb.type = 'button'; mb.textContent = 'Menu'; mb.setAttribute('aria-expanded', 'false'); hdr.appendChild(mb);
  const scrim = document.createElement('div'); scrim.className = 'px-scrim'; document.body.appendChild(scrim);
  const setMenu = o => { document.body.classList.toggle('px-menu-open', o); mb.setAttribute('aria-expanded', String(o)); };
  mb.onclick = () => setMenu(!document.body.classList.contains('px-menu-open')); scrim.onclick = () => setMenu(false);
  bar.addEventListener('click', e => { if (e.target.closest('button')) setTimeout(() => setMenu(false), 0); });

  const arow = document.querySelector('.actions-row'), badge = $('selectedCountBadge');
  arow.querySelectorAll('button').forEach(b => {
    const t = b.classList.contains('btn-in') ? 'Check in' : b.classList.contains('btn-out') ? 'Check out' : b.classList.contains('btn-absent') ? 'Absent' : 'Transfer';
    b.innerHTML = '<span>' + t + '</span><span class="pxn"></span>'; b.setAttribute('aria-label', t + ' selected workers');
  });
  const updCount = () => { const n = parseInt(badge.textContent, 10) || 0; arow.classList.toggle('none', !n); arow.querySelectorAll('.pxn').forEach(x => { x.textContent = n ? '(' + n + ')' : ''; }); };
  new MutationObserver(updCount).observe(badge, { childList: true, characterData: true, subtree: true }); updCount();

  const prog = document.createElement('div'); prog.id = 'pxProg'; const msb = document.querySelector('.multi-select-box'); if (msb) msb.before(prog);
  function drawProg() {
    const proj = $('projectSelect').value; if (!proj) { prog.innerHTML = ''; return; }
    const d = today(), me = get('att_whoid', '').toLowerCase();
    const base = (isForeman && !showAll && workers.some(w => w.fm)) ? workers.filter(w => me && String(w.fm || '').toLowerCase() === me) : workers;
    const L = logs.filter(l => l.project === proj), on = new Set(L.filter(l => getEntryStatus(l) === 'active').map(l => l.empId)), done = new Set(), ab = new Set();
    L.filter(l => l.date === d).forEach(l => { const s2 = getEntryStatus(l); if (s2 === 'absent') ab.add(l.empId); else if (s2 !== 'active') done.add(l.empId); });
    on.forEach(id => { done.delete(id); ab.delete(id); });
    const wait = base.filter(w => !on.has(w.id) && !done.has(w.id) && !ab.has(w.id)).length;
    prog.innerHTML = '<span class="in"><b>' + on.size + '</b> checked in</span><span><b>' + done.size + '</b> checked out</span><span class="ab"><b>' + ab.size + '</b> absent</span><span><b>' + wait + '</b> waiting</span>';
  }
  const rc2 = window.renderWorkerChecklist; window.renderWorkerChecklist = function () { rc2.apply(this, arguments); drawProg(); updCount(); };
  const rl2 = window.renderLogs;
  window.renderLogs = function () {
    rl2.apply(this, arguments); drawProg();
    if (isForeman) document.querySelectorAll('#logsBody button').forEach(b => {   /* foremen: no Delete, and Edit only on their own recent records */
      const oc = b.getAttribute('onclick') || '';
      if (oc.indexOf('deleteSingleLog') === 0) { b.remove(); return; }
      const m = oc.match(/openEditModal\('(.+)'\)/), l = m && logs.find(x => x.id === m[1]);
      if (l && !canEditLog(l)) b.remove();
    });
  };
  renderLogs();
  drawProg();

  const undo = document.createElement('div'); undo.id = 'pxUndo'; undo.innerHTML = '<span>Saved.</span><button type="button">Undo</button>'; document.body.appendChild(undo); let undoT = null;
  /* ---------- a worker cannot be in two places at once ---------- */
  (function () {
    const orig = window.recordBatchPunch; if (typeof orig !== 'function') return;
    window.recordBatchPunch = function (action) {
      const proj = $('projectSelect').value, ids = [...selectedWorkerIds];
      if (!proj || !ids.length) return orig.apply(this, arguments);
      const act = id => logs.filter(l => l.empId === id && getEntryStatus(l) === 'active');
      const nm = id => (workers.find(w => w.id === id) || {}).name || id;
      const since = l => l.checkIn.slice(0, 5) + (l.date === today() ? '' : ' on ' + l.date);
      if (action === 'IN') {
        const clash = ids.map(id => act(id).find(l => l.project !== proj)).filter(Boolean);
        if (clash.length) {
          const max = get(K.max, 12), now = new Date(), long = clash.filter(l => (now - new Date(l.date + 'T' + l.checkIn)) / 36e5 > max);
          const line = l => '- ' + l.name + ': ' + l.project + ', since ' + since(l);
          if (long.length) return alert('These workers are still checked in at another project for more than ' + max + ' hours:\n' + long.map(line).join('\n') + '\n\nFix their old check-out time first (tap Fix in the yellow banner, or Edit in the logs), then check them in here.\nNothing was changed.');
          if (!confirm(clash.length + ' worker(s) are still checked in at another project:\n' + clash.map(line).join('\n') + '\n\nCheck them out there now and check them in here?')) return;
          const t = getLocalTimeStr(now);
          clash.forEach(l => { l.checkOut = t; l.status = 'completed'; l.remarks = (l.remarks ? l.remarks + ' | ' : '') + 'Checked out when moved to ' + proj; });
        }
      } else if (action === 'OUT') {
        const missing = ids.filter(id => !act(id).some(l => l.project === proj));
        if (missing.length) {
          const where = id => { const o = act(id)[0]; return nm(id) + (o ? ' (checked in at ' + o.project + ')' : ' (not checked in)'); };
          return alert('These workers are not checked in at ' + proj + ':\n' + missing.map(id => '- ' + where(id)).join('\n') + '\n\nSelect the project where they are checked in, then Check out. Nothing was changed.');
        }
      }
      return orig.apply(this, arguments);
    };
  })();

  function offerUndo(bm, ids) {
    undo.style.display = 'flex'; clearTimeout(undoT); undoT = setTimeout(() => { undo.style.display = 'none'; }, 8000);
    undo.querySelector('button').onclick = () => {
      let next = logs.filter(l => !ids.includes(l.id));
      ids.forEach(id => { if (bm.has(id)) next.push(JSON.parse(bm.get(id))); });
      logs = next; safeStorageSet(LOGS_KEY, JSON.stringify(logs)); renderLogs(); renderWorkerChecklist(); undo.style.display = 'none'; showToast('Undone');
    };
  }
  ['recordBatchPunch', 'markSelectedAbsent', 'transferSelectedWorkers'].forEach(n => {
    const o = window[n]; if (typeof o !== 'function') return;
    window[n] = function () {
      const bm = new Map(logs.map(l => [l.id, JSON.stringify(l)])), r = o.apply(this, arguments);
      const am = new Map(logs.map(l => [l.id, JSON.stringify(l)])), ids = [...new Set([...bm.keys(), ...am.keys()])].filter(id => bm.get(id) !== am.get(id));
      if (ids.length) { if (navigator.vibrate) navigator.vibrate(25); offerUndo(bm, ids); }
      return r;
    };
  });

  /* ---------- storage warning + safe clean-up ---------- */
  const store = document.createElement('div'); store.id = 'pxBanner2'; store.style.cssText = 'display:none;background:#fdf0cf;color:#6b3f06;border:1px solid #e3b24a;border-radius:12px;padding:10px 14px;margin-bottom:12px;font-weight:600;font-size:.9rem'; banner.after(store);
  function checkStorage() {
    let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || '').length; } } catch (e) {}
    const mb = n * 2 / 1048576;
    store.style.display = mb > 3.5 ? 'block' : 'none';
    store.textContent = 'This phone\u2019s storage is almost full (about ' + mb.toFixed(1) + ' of 5 MB). Tap Menu > Backup now' + (isForeman ? ', then tell your admin.' : ', then Settings > Free up space.');
  }
  checkStorage();

  if (isForeman) {
    const oe = window.openEditModal;
    window.openEditModal = function (id) {
      const l = logs.find(x => x.id === id); if (!l) return;
      if (!canEditLog(l)) return alert('You can only fix your own records from today or yesterday, and only while that day is open. Please ask your admin.');
      oe.apply(this, arguments);
      ['editDate', 'editProject', 'editStatus'].forEach(i => { $(i).disabled = true; });   /* only the times and the remark can be changed */
    };
    window.deleteSingleLog = function () { alert('Only the admin can delete records.'); };
  }

  /* ---------- Excel export for any date range (foreman and admin) ---------- */
  let expRange = null;
  const ogf = window.getFilteredLogs;
  window.getFilteredLogs = function () {
    if (!expRange) return ogf.apply(this, arguments);
    const r = expRange;
    return logs.filter(l => l.date >= r.from && l.date <= r.to && (!r.project || l.project === r.project) && (!r.by || (l.by || '') === r.by) && (!r.status || getEntryStatus(l) === r.status));
  };
  const origExport = window.exportExcel;
  window.exportExcel = function () {
    const dstr = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const ago = n => dstr(new Date(Date.now() - n * 864e5)), now = new Date();
    const lastM = new Date(now.getFullYear(), now.getMonth() - 1, 1), lastMEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const quick = { today: [ago(0), ago(0)], yest: [ago(1), ago(1)], week: [ago(6), ago(0)], month: [dstr(new Date(now.getFullYear(), now.getMonth(), 1)), ago(0)], last: [dstr(lastM), dstr(lastMEnd)] };
    const projs = [...new Set([...projects, ...logs.map(l => l.project)])].filter(Boolean).sort(), bys = [...new Set(logs.map(l => l.by).filter(Boolean))].sort();
    dlg.innerHTML = '<h3>Export to Excel</h3><div class="row"><div><label>From</label><input type="date" id="xF"></div><div><label>To</label><input type="date" id="xT"></div></div>' +
      '<div class="row" style="gap:6px"><button class="btn-sec" data-q="today" style="width:auto">Today</button><button class="btn-sec" data-q="yest" style="width:auto">Yesterday</button><button class="btn-sec" data-q="week" style="width:auto">Last 7 days</button><button class="btn-sec" data-q="month" style="width:auto">This month</button><button class="btn-sec" data-q="last" style="width:auto">Last month</button></div>' +
      '<div class="row"><div><label>Project</label><select id="xP"><option value="">All projects</option>' + projs.map(p => '<option>' + esc(p) + '</option>').join('') + '</select></div>' +
      '<div><label>Status</label><select id="xS"><option value="">All</option><option value="active">On site</option><option value="completed">Completed</option><option value="absent">Absent</option></select></div>' +
      (isForeman ? '' : '<div><label>Recorded by</label><select id="xB"><option value="">Everyone</option>' + bys.map(b => '<option>' + esc(b) + '</option>').join('') + '</select></div>') + '</div>' +
      '<div id="xInfo" class="note" style="font-weight:600;margin:6px 0"></div>' +
      '<div class="row"><button id="xGo" style="width:auto">Download Excel</button>' + (isForeman ? '' : '<button class="btn-sec" id="xLoad" style="width:auto">Load older records from Sheet</button>') + '<button class="btn-sec" id="xX" style="width:auto">Cancel</button></div>';
    const cur = () => ({ from: $('xF').value, to: $('xT').value, project: $('xP').value, status: $('xS').value, by: $('xB') ? $('xB').value : '' });
    const match = r => logs.filter(l => l.date >= r.from && l.date <= r.to && (!r.project || l.project === r.project) && (!r.by || (l.by || '') === r.by) && (!r.status || getEntryStatus(l) === r.status));
    const info = () => { const r = cur(); if (!r.from || !r.to || r.from > r.to) { $('xInfo').textContent = 'Choose a valid From and To date.'; return; } const m = match(r); $('xInfo').textContent = m.length + ' record(s), ' + new Set(m.map(l => l.empId)).size + ' worker(s), from ' + r.from + ' to ' + r.to + '.'; };
    const setQ = k => { $('xF').value = quick[k][0]; $('xT').value = quick[k][1]; info(); };
    dlg.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => setQ(b.dataset.q); });
    ['xF', 'xT', 'xP', 'xS', 'xB'].forEach(i => { if ($(i)) $(i).onchange = info; });
    $('xX').onclick = () => dlg.close();
    if ($('xLoad')) $('xLoad').onclick = async () => { const f = $('xF').value; if (!f) return alert('Choose a From date first.'); $('xInfo').textContent = 'Loading from the Sheet...'; await pullLogs(f); info(); };
    $('xGo').onclick = () => {
      const r = cur(); if (!r.from || !r.to || r.from > r.to) return alert('Choose a valid From and To date.');
      if (!match(r).length) return alert('No records found for these dates and filters.');
      const slug = t => String(t).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28);
      const fname = 'Site_Attendance_' + r.from + (r.from === r.to ? '' : '_to_' + r.to) + (r.project ? '_' + slug(r.project) : '') + (r.by ? '_' + slug(r.by) : (isForeman && get('att_who', '') ? '_' + slug(get('att_who', '')) : '')) + '.xlsx';
      const ow = typeof XLSX !== 'undefined' ? XLSX.writeFile : null; if (ow) XLSX.writeFile = wb => ow.call(XLSX, wb, fname);
      expRange = r; try { origExport(); } finally { expRange = null; if (ow) XLSX.writeFile = ow; }
      dlg.close();
    };
    setQ('today'); if (!dlg.open) dlg.showModal();
  };

  status();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
