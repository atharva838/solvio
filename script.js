(() => {
'use strict';
const KEY = 'solvio.v1', THEME = 'solvio.theme';
const COLS = [['open', 'Open'], ['doing', 'In progress'], ['solved', 'Solved']];
const CATS = ['Study', 'Work', 'Tech', 'Health', 'Money', 'Home', 'Campus', 'Other'];
const PRI = ['Low', 'Medium', 'High'];
const SAMPLE = {
  id: 'sample', title: 'Wi-Fi drops every evening', cat: 'Tech', pri: 'High', status: 'doing',
  desc: 'The connection dies around 8 pm and only a router restart fixes it.',
  whys: ['The router restarts itself', 'It overheats', 'It sits inside a closed cabinet', '', ''],
  steps: [{ t: 'Move the router out of the cabinet', d: true }, { t: 'Check for a firmware update', d: false }, { t: 'Log the drops for three evenings', d: false }]
};
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const opts = (arr, sel) => arr.map((v) => `<option${v === sel ? ' selected' : ''}>${v}</option>`).join('');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

let problems = [], openId = null;
const filters = { q: '', cat: 'all', pri: 'all' };
const get = (id) => problems.find((p) => p.id === id);

function normalize(p) {
  p = p || {};
  return {
    id: String(p.id || uid()),
    title: String(p.title || 'Untitled problem').slice(0, 120),
    desc: String(p.desc || '').slice(0, 1000),
    cat: CATS.includes(p.cat) ? p.cat : 'Other',
    pri: PRI.includes(p.pri) ? p.pri : 'Medium',
    due: /^\d{4}-\d{2}-\d{2}$/.test(p.due) ? p.due : '',
    status: COLS.some((c) => c[0] === p.status) ? p.status : 'open',
    whys: Array.from({ length: 5 }, (_, i) => String((p.whys || [])[i] || '').slice(0, 200)),
    steps: (Array.isArray(p.steps) ? p.steps : []).slice(0, 50)
      .map((s) => ({ t: String((s && s.t) || '').slice(0, 140), d: !!(s && s.d) })).filter((s) => s.t)
  };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify({ problems })); } catch (e) { /* storage blocked */ } }
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
  if (raw === null) { problems = [normalize(SAMPLE)]; save(); return; }
  try { problems = (JSON.parse(raw).problems || []).map(normalize); } catch (e) { problems = []; }
}

let tt;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ---------- render ---------- */
const progress = (p) => (p.steps.length ? Math.round(p.steps.filter((s) => s.d).length / p.steps.length * 100) : 0);
function visible(p) {
  const q = filters.q.toLowerCase();
  return (filters.cat === 'all' || p.cat === filters.cat) && (filters.pri === 'all' || p.pri === filters.pri) &&
    (!q || `${p.title} ${p.desc} ${p.cat}`.toLowerCase().includes(q));
}
function card(p) {
  const late = p.due && p.status !== 'solved' && p.due < today();
  const next = p.status === 'open' ? 'Start' : p.status === 'doing' ? 'Mark solved' : '';
  return `<article class="card pri-${p.pri}" draggable="true" data-id="${esc(p.id)}" tabindex="0" aria-label="${esc(p.title)}">
    <h3>${esc(p.title)}</h3>
    <div class="chips"><span class="chip">${p.cat}</span><span class="chip">${p.pri} priority</span>${p.due ? `<span class="chip${late ? ' late' : ''}">${late ? 'Overdue ' : 'Due '}${p.due}</span>` : ''}</div>
    <div class="bar" title="${progress(p)}% of steps done"><i style="width:${progress(p)}%"></i></div>
    <div class="acts">${p.status !== 'open' ? '<button class="ghost" data-move="-1" type="button">Back</button>' : ''}<span class="sp"></span>${next ? `<button class="ghost" data-move="1" type="button">${next}</button>` : ''}</div>
  </article>`;
}
function render() {
  const n = (s) => problems.filter((p) => p.status === s).length;
  const rate = problems.length ? Math.round(n('solved') / problems.length * 100) : 0;
  $('#stats').innerHTML = [['Total', problems.length], ['Open', n('open')], ['In progress', n('doing')], ['Solved', n('solved')], ['Solve rate', rate + '%']]
    .map(([l, v]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  $('#board').innerHTML = COLS.map(([k, label]) => {
    const items = problems.filter((p) => p.status === k && visible(p));
    return `<section class="col" data-col="${k}"><h2>${label}<small>${items.length}</small></h2><div class="list">${items.map(card).join('') || '<p class="empty">Nothing here. Add a problem or drag a card in.</p>'}</div></section>`;
  }).join('');
}

/* ---------- actions ---------- */
function setStatus(id, st) {
  const p = get(id);
  if (!p || p.status === st) return;
  p.status = st; save(); render();
  toast(st === 'solved' ? 'Marked as solved' : 'Moved to ' + COLS.find((c) => c[0] === st)[1]);
}
function move(id, dir) {
  const p = get(id); if (!p) return;
  const i = COLS.findIndex((c) => c[0] === p.status) + dir;
  if (i >= 0 && i < COLS.length) setStatus(id, COLS[i][0]);
}
function clearSolved() {
  const k = problems.filter((p) => p.status === 'solved').length;
  if (!k) return toast('No solved problems to delete');
  if (!confirm(`Delete ${k} solved problem${k > 1 ? 's' : ''}?`)) return;
  problems = problems.filter((p) => p.status !== 'solved'); save(); render(); toast('Solved problems deleted');
}
function exportJSON() {
  const b = new Blob([JSON.stringify({ problems }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = 'solvio-backup.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Exported solvio-backup.json');
}
function importJSON(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!d || !Array.isArray(d.problems)) throw new Error('bad');
      const have = new Set(problems.map((p) => p.id));
      const add = d.problems.map(normalize).filter((p) => !have.has(p.id));
      problems = add.concat(problems); save(); render();
      toast(`Imported ${add.length} problem${add.length === 1 ? '' : 's'}`);
    } catch (e) { toast('That file is not a Solvio backup'); }
  };
  r.readAsText(file);
}
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#themeBtn').textContent = t === 'dark' ? 'Light mode' : 'Dark mode';
}
function toggleTheme() {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(t);
  try { localStorage.setItem(THEME, t); } catch (e) { /* ignore */ }
}
function setFilter(k, v) { filters[k] = v; $('#f' + (k === 'cat' ? 'Cat' : 'Pri')).value = v; render(); }

/* ---------- detail dialog ---------- */
const dlg = $('#detail');
function openDetail(id) {
  const p = get(id); if (!p) return;
  openId = id;
  const st = dlg.scrollTop;
  dlg.innerHTML = `<form method="dialog" class="x"><button class="ghost" aria-label="Close">Close</button></form>
  <input class="title" data-f="title" maxlength="120" value="${esc(p.title)}" aria-label="Title">
  <label>Description<textarea data-f="desc" rows="2" maxlength="1000">${esc(p.desc)}</textarea></label>
  <div class="row">
    <label>Status<select data-f="status">${COLS.map(([k, l]) => `<option value="${k}"${k === p.status ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>Priority<select data-f="pri">${opts(PRI, p.pri)}</select></label>
    <label>Category<select data-f="cat">${opts(CATS, p.cat)}</select></label>
    <label>Due date<input type="date" data-f="due" value="${esc(p.due)}"></label>
  </div>
  <h3>Find the root cause: ask why five times</h3>
  ${p.whys.map((w, i) => `<label>Why ${i + 1}<input data-why="${i}" maxlength="200" value="${esc(w)}" placeholder="${i ? 'Because...' : 'Why is this happening?'}"></label>`).join('')}
  <h3>Action steps <span id="pct">${progress(p)}%</span></h3>
  <div class="bar"><i id="pbar" style="width:${progress(p)}%"></i></div>
  <ul class="steps">${p.steps.map((s, i) => `<li><label><input type="checkbox" data-step="${i}"${s.d ? ' checked' : ''}><span>${esc(s.t)}</span></label><button class="ghost" type="button" data-del="${i}" aria-label="Remove step">Remove</button></li>`).join('')}</ul>
  <form id="stepForm" class="inline"><input id="stepIn" required maxlength="140" placeholder="Add the next step" aria-label="New step"><button class="primary" type="submit">Add step</button></form>
  <button class="danger" type="button" data-delete>Delete problem</button>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = st;
}
dlg.addEventListener('input', (e) => {
  const p = get(openId), t = e.target; if (!p) return;
  if (t.dataset.f) p[t.dataset.f] = t.value;
  else if (t.dataset.why !== undefined) p.whys[+t.dataset.why] = t.value;
  else return;
  save();
});
dlg.addEventListener('change', (e) => {
  const p = get(openId), t = e.target; if (!p) return;
  if (t.dataset.step !== undefined) {
    p.steps[+t.dataset.step].d = t.checked; save();
    $('#pct').textContent = progress(p) + '%'; $('#pbar').style.width = progress(p) + '%';
  } else if (t.dataset.f) { p[t.dataset.f] = t.value; save(); }
});
dlg.addEventListener('click', (e) => {
  if (outside(dlg, e)) return dlg.close();
  const b = e.target.closest('button'), p = get(openId); if (!b || !p) return;
  if (b.dataset.del !== undefined) { p.steps.splice(+b.dataset.del, 1); save(); openDetail(p.id); }
  else if (b.hasAttribute('data-delete') && confirm('Delete this problem for good?')) {
    problems = problems.filter((x) => x.id !== p.id); save(); dlg.close(); toast('Problem deleted');
  }
});
dlg.addEventListener('submit', (e) => {
  if (e.target.id !== 'stepForm') return;
  e.preventDefault();
  const p = get(openId), v = $('#stepIn').value.trim(); if (!p || !v) return;
  if (p.steps.length >= 50) return toast('You can add up to 50 steps');
  p.steps.push({ t: v, d: false }); save(); openDetail(p.id); $('#stepIn').focus();
});
dlg.addEventListener('close', () => {
  const p = get(openId);
  if (p && !p.title.trim()) p.title = 'Untitled problem';
  openId = null; save(); render();
});
function outside(d, e) {
  if (e.target !== d) return false;
  const r = d.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

/* ---------- board events (click, keyboard, drag and drop) ---------- */
const board = $('#board');
board.addEventListener('click', (e) => {
  const c = e.target.closest('.card'); if (!c) return;
  const b = e.target.closest('button');
  if (b && b.dataset.move) move(c.dataset.id, +b.dataset.move); else openDetail(c.dataset.id);
});
board.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.classList.contains('card')) openDetail(e.target.dataset.id);
});
board.addEventListener('dragstart', (e) => {
  const c = e.target.closest('.card'); if (!c) return;
  e.dataTransfer.setData('text/plain', c.dataset.id); e.dataTransfer.effectAllowed = 'move';
  c.classList.add('drag');
});
board.addEventListener('dragend', () => { board.querySelectorAll('.drag,.over').forEach((x) => x.classList.remove('drag', 'over')); });
board.addEventListener('dragover', (e) => {
  const col = e.target.closest('.col'); if (!col) return;
  e.preventDefault(); board.querySelectorAll('.over').forEach((x) => x !== col && x.classList.remove('over')); col.classList.add('over');
});
board.addEventListener('drop', (e) => {
  const col = e.target.closest('.col'); if (!col) return;
  e.preventDefault(); setStatus(e.dataTransfer.getData('text/plain'), col.dataset.col);
});

/* ---------- command palette ---------- */
const pal = $('#palette');
let cmds = [], sel = 0;
const commands = () => [
  { n: 'Add a new problem', run: () => { $('#qTitle').scrollIntoView({ block: 'center' }); $('#qTitle').focus(); } },
  { n: 'Switch light or dark mode', run: toggleTheme },
  { n: 'Export problems as JSON', run: exportJSON },
  { n: 'Import problems from JSON', run: () => $('#importFile').click() },
  { n: 'Delete all solved problems', run: clearSolved },
  { n: 'Show only high priority', run: () => setFilter('pri', 'High') },
  { n: 'Clear all filters', run: () => { $('#search').value = ''; filters.q = ''; setFilter('cat', 'all'); setFilter('pri', 'all'); } }
].concat(problems.map((p) => ({ n: 'Open: ' + p.title, run: () => openDetail(p.id) })));
function palRender() {
  const q = $('#palIn').value.toLowerCase();
  cmds = commands().filter((c) => c.n.toLowerCase().includes(q)).slice(0, 8);
  sel = Math.min(sel, Math.max(cmds.length - 1, 0));
  $('#palList').innerHTML = cmds.map((c, i) => `<li role="option" data-i="${i}" class="${i === sel ? 'on' : ''}">${esc(c.n)}</li>`).join('') || '<li>No match</li>';
}
function palOpen() { $('#palIn').value = ''; sel = 0; palRender(); if (!pal.open) pal.showModal(); $('#palIn').focus(); }
function palRun(i) { const c = cmds[i]; if (!c) return; pal.close(); c.run(); }
$('#palIn').addEventListener('input', () => { sel = 0; palRender(); });
$('#palIn').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, cmds.length - 1); palRender(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); palRender(); }
  else if (e.key === 'Enter') { e.preventDefault(); palRun(sel); }
});
pal.addEventListener('click', (e) => {
  if (outside(pal, e)) return pal.close();
  const li = e.target.closest('li[data-i]'); if (li) palRun(+li.dataset.i);
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.open ? pal.close() : palOpen(); }
  else if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); $('#search').focus(); }
});

/* ---------- init ---------- */
$('#qCat').innerHTML = opts(CATS, 'Other');
$('#qPri').innerHTML = opts(PRI, 'Medium');
$('#fCat').innerHTML = '<option value="all">All categories</option>' + opts(CATS);
$('#fPri').innerHTML = '<option value="all">All priorities</option>' + opts(PRI);
$('#quick').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = $('#qTitle').value.trim(); if (!t) return;
  const p = normalize({ id: uid(), title: t, cat: $('#qCat').value, pri: $('#qPri').value, due: $('#qDue').value });
  problems.unshift(p); save(); e.target.reset(); render(); openDetail(p.id);
});
$('#search').addEventListener('input', (e) => { filters.q = e.target.value.trim(); render(); });
$('#fCat').addEventListener('change', (e) => setFilter('cat', e.target.value));
$('#fPri').addEventListener('change', (e) => setFilter('pri', e.target.value));
$('#themeBtn').addEventListener('click', toggleTheme);
$('#paletteBtn').addEventListener('click', palOpen);
$('#exportBtn').addEventListener('click', exportJSON);
$('#importBtn').addEventListener('click', () => $('#importFile').click());
$('#importFile').addEventListener('change', (e) => { if (e.target.files[0]) importJSON(e.target.files[0]); e.target.value = ''; });
$('#clearBtn').addEventListener('click', clearSolved);

const cur = $('#cursor');
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  addEventListener('mousemove', (e) => { cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; cur.classList.add('on'); });
  document.addEventListener('mouseover', (e) => cur.classList.toggle('big', !!(e.target.closest && e.target.closest('button,a,.card,input,select,textarea,label,li'))));
}

load();
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
render();
})();
