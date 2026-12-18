// Student guide: format finder, question builder, timeline, and the account-backed planner.
import { db, doc, getDoc, setDoc, updateDoc, collection, onSnapshot, serverTimestamp } from './firebase.js?v=7';
import { $, esc, watchSession, renderAccount, openAuth, getClass, friendly, fmtDate, tsDate } from './common.js?v=7';
import { FORMATS, formatName, DATA, PERMS, RUB, RLV, MS, MS_POSTER, DUE, DRAFT, STAGES, SECTIONS, normalize, progress } from './guide-data.js?v=7';

let state = normalize();
let session = { user: null, profile: null };
// Staff can try the planner, but nothing is saved, so they never appear in the student list.
const STAFF_MSG = 'Preview only: you\'re signed in as staff, so this planner isn\'t saved and you won\'t appear as a student.';
let loadedFor = null, loadingFor = null, lastLink = '', saveTimer = null, fbUnsub = null;
const classCache = {};

/* ---------- hero progress ---------- */
function drawArc() {
  const p = progress(state);
  $('arc').innerHTML = STAGES.map((st, i) => `<div class="stage"><div class="dot ${p[i] >= 1 ? 'done' : ''}">${p[i] >= 1 ? '✓' : Math.round(p[i] * 100)}</div><div><h4>${st[0]}</h4><p>${st[1]}</p><div class="bar"><i style="width:${Math.round(p[i] * 100)}%"></i></div></div></div>`).join('');
  $('pct').textContent = Math.round(p.reduce((a, b) => a + b, 0) / 4 * 100) + '%';
  $('fmtLabel').textContent = state.format ? formatName(state.format) : 'No format chosen yet';
}

/* ---------- format cards ---------- */
$('cards').innerHTML = Object.entries(FORMATS).map(([k, f]) => `<article class="card" id="fmt-${k}"><h3>${f.name}</h3><p>${f.what}</p><dl><dt>Best if</dt><dd>${f.best}</dd><dt>What you'll produce</dt><dd><ul>${f.make.map((m) => `<li>${m}</li>`).join('')}</ul></dd></dl>${f.extra}<div class="acts"><button type="button" class="ghost" data-pick="${k}">Choose this format</button></div></article>`).join('');
document.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
  if (!loadedFor) { openAuth(session.user ? 'profile' : 'signin'); return; }
  state.format = b.dataset.pick; $('p_format').value = state.format; fmtChecks(); srcs(); tl(); change();
  b.textContent = 'Chosen. It\'s in your planner';
}));

/* ---------- format finder ---------- */
$('finder').addEventListener('change', () => {
  const g = (n) => document.querySelector(`input[name=${n}]:checked`)?.value;
  const a = [g('q1'), g('q2'), g('q3')];
  if (a.some((x) => !x)) return;
  const sc = { poster: 0, litrev: 0, unit: 0, tool: 0 };
  ({ a: () => { sc.poster += 2; sc.unit += 1; }, b: () => { sc.litrev += 3; }, c: () => { sc.tool += 3; }, d: () => { sc.unit += 2; sc.tool += 1; } })[a[0]]();
  ({ a: () => { sc.unit += 2; sc.poster += 1; }, b: () => { sc.poster += 1; sc.tool += 1; }, c: () => { sc.litrev += 2; } })[a[1]]();
  ({ a: () => { sc.poster += 2; }, b: () => { sc.litrev += 2; }, c: () => { sc.unit += 1; sc.tool += 1; } })[a[2]]();
  const r = Object.entries(sc).sort((x, y) => y[1] - x[1]);
  $('finderOut').innerHTML = `<small>Your suggestion</small><b>${FORMATS[r[0][0]].name}</b><p>${FORMATS[r[0][0]].best}</p><p class="note">Runner-up: ${FORMATS[r[1][0]].name}</p><a class="btn ghost" href="#fmt-${r[0][0]}">Read the full description</a>`;
});

/* ---------- research question hints and builder ---------- */
function hints(q) {
  const t = String(q || '').trim(), out = [];
  if (!t) return '';
  if (/^(is|are|does|do|did|can|will|should|would)\b/i.test(t)) out.push(['warn', 'It reads as a yes-or-no question. Try starting with How, What, or To what extent.']); else out.push(['ok', 'Open question stem.']);
  if (/\b(best|improve[sd]?|increase[sd]?)\b/i.test(t) && !/to what extent/i.test(t)) out.push(['warn', 'Words like "best", "improve" or "increase" can assume the answer. Consider "affect" or "change".']);
  const w = t.split(/\s+/).length;
  if (w < 10) out.push(['warn', 'It may be too broad. Name the learners, the outcome and the context.']);
  else if (w > 40) out.push(['warn', 'It\'s long. Is it really two questions?']);
  else out.push(['ok', 'A workable length.']);
  if (!t.endsWith('?')) out.push(['warn', 'End it with a question mark.']);
  return out.map(([c, m]) => `<li class="${c === 'warn' ? 'warn' : ''}">${esc(m)}</li>`).join('');
}
const STEMS = [(s, o, l, c) => `How does ${s} affect ${o} for ${l} in ${c}?`, (s, o, l, c) => `What happens to ${o} when ${l} in ${c} use ${s}?`, (s, o, l, c) => `To what extent does ${s} support ${o} among ${l} in ${c}?`, (s, o, l, c) => `How do ${l} in ${c} describe their experience with ${s}?`, (s, o, l, c) => `What does current research say about ${s} and ${o} for ${l}?`];
function qb() {
  const v = (id) => $(id).value.trim() || $(id).placeholder;
  const q = STEMS[+$('qbStem').value](v('qbS'), v('qbO'), v('qbL'), v('qbC'));
  $('qbOut').textContent = q; $('qbHints').innerHTML = hints(q); return q;
}
['qbStem', 'qbS', 'qbO', 'qbL', 'qbC'].forEach((id) => $(id).addEventListener('input', qb));
$('qbUse').addEventListener('click', () => {
  if (!loadedFor) { $('qbMsg').textContent = 'Sign in to save this question to your planner.'; openAuth(session.user ? 'profile' : 'signin'); return; }
  state.rq1 = qb(); $('p_rq1').value = state.rq1; $('rqHints').innerHTML = hints(state.rq1); change();
  $('qbMsg').textContent = 'Added to your planner. Edit it there anytime.';
});

/* ---------- timeline ---------- */
function tl() {
  const poster = state.format === 'poster', list = poster ? MS_POSTER : MS;
  let d0 = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(state.start || '')) { const [y, m, d] = state.start.split('-').map(Number); d0 = new Date(y, m - 1, d); }
  const DAY = 864e5;
  let at = null;
  if (d0) {
    const yr = d0.getMonth() <= 3 ? d0.getFullYear() : d0.getFullYear() + 1;
    const due = new Date(yr, DUE.m, DUE.d), draft = new Date(yr, DRAFT.m, DRAFT.d);
    const pts = poster && d0 < draft ? [[1, d0], [11, draft], [15, due]] : [[1, d0], [15, due]];
    if (d0 < due) at = (w) => { for (let i = 0; i < pts.length - 1; i++) { const [a, da] = pts[i], [b, db] = pts[i + 1]; if (w <= b) return new Date(da.getTime() + (db - da) * (w - a) / (b - a)); } return due; };
    else at = (w) => new Date(d0.getTime() + (w - 1) * 7 * DAY);
  }
  const md = (dt) => dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  $('tl').innerHTML = list.map(([w, t, n, fix]) => {
    let dt = at ? at(w) : null;
    if (dt && !fix) dt = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - (dt.getDay() + 6) % 7);
    const lab = fix ? (fix === 'due' ? DUE : DRAFT).label : dt ? `Week ${Math.max(1, Math.round((dt - d0) / (7 * DAY)) + 1)}` : `Week ${w}`;
    const when = fix ? (dt ? `About ${md(dt)}` : 'See your course calendar') : dt ? `Week of ${md(dt)}` : 'Add a start date';
    return `<div><b>${lab}</b><span>${when}</span><p style="margin:0"><strong>${t}</strong>${n ? `<em>${n}</em>` : ''}</p></div>`;
  }).join('');
}
$('tlStart').addEventListener('input', (e) => { state.start = e.target.value; tl(); change(false); });

/* ---------- planner fields ---------- */
const chkGroup = (el, list, key) => { $(el).innerHTML = list.map((x, i) => `<label><input type="checkbox" id="${key}${i}" data-arr="${key}" value="${esc(x)}">${esc(x)}</label>`).join(''); };
chkGroup('dataChk', DATA, 'data'); chkGroup('permChk', PERMS, 'perms');

function fmtChecks() {
  const f = FORMATS[state.format];
  if (!f) { $('fmtChk').innerHTML = '<p class="note">Choose one of the four main formats to see its checklist.</p>'; return; }
  const c = state.checks[state.format] || [];
  $('fmtChk').innerHTML = f.checks.map((x, i) => `<label><input type="checkbox" id="fc${i}" data-fc="${i}" ${c.includes(i) ? 'checked' : ''}>${esc(x)}</label>`).join('');
}
const srcLabel = () => {
  const n = state.sources.filter((x) => x.c && x.c.trim()).length;
  $('srcCount').textContent = `${n} source${n === 1 ? '' : 's'} (target about ${state.format === 'litrev' ? '25+' : '10–15'})`;
};
function srcs() {
  $('srcs').innerHTML = state.sources.map((s, i) => `<div class="src"><input aria-label="Citation ${i + 1}" data-si="${i}" data-sf="c" value="${esc(s.c)}" placeholder="Author, A. (2023). Title. Journal, 12(3), 45–67."><input aria-label="Key finding ${i + 1}" data-si="${i}" data-sf="f" value="${esc(s.f)}"><input aria-label="Themes ${i + 1}" data-si="${i}" data-sf="t" value="${esc(s.t)}"><button type="button" class="ghost" data-del="${i}" aria-label="Remove source ${i + 1}">✕</button></div>`).join('');
  srcLabel();
}
$('addSrc').addEventListener('click', () => { state.sources.push({ c: '', f: '', t: '' }); srcs(); change(); $('srcs').lastElementChild?.querySelector('input')?.focus(); });
$('srcs').addEventListener('input', (e) => { const t = e.target; if (t.dataset.si != null) { state.sources[+t.dataset.si][t.dataset.sf] = t.value; srcLabel(); change(); } });
$('srcs').addEventListener('click', (e) => { const b = e.target.closest('[data-del]'); if (b) { state.sources.splice(+b.dataset.del, 1); srcs(); change(); } });
$('pl').addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.k) {
    state[t.dataset.k] = t.value;
    if (t.dataset.k === 'format') { fmtChecks(); srcs(); tl(); }
    if (t.dataset.k === 'rq1') $('rqHints').innerHTML = hints(t.value);
    change();
  } else if (t.dataset.arr) {
    const a = state[t.dataset.arr], i = a.indexOf(t.value);
    if (t.checked && i < 0) a.push(t.value);
    if (!t.checked && i >= 0) a.splice(i, 1);
    change();
  } else if (t.dataset.fc != null) {
    const c = state.checks[state.format] || (state.checks[state.format] = []);
    const n = +t.dataset.fc, i = c.indexOf(n);
    if (t.checked && i < 0) c.push(n);
    if (!t.checked && i >= 0) c.splice(i, 1);
    change();
  }
});

/* ---------- self-check ---------- */
function rub() {
  $('rub').innerHTML = RUB.map((r, i) => {
    const v = state.rubric[i];
    return `<div><p>${r}</p><select id="rb${i}" data-rb="${i}" class="${v != null && v !== '' ? 'r' + v : ''}" aria-label="${esc(r)}"><option value="">Rate</option>${RLV.map((l, j) => `<option value="${j}" ${String(v) === String(j) ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
  }).join('');
  const c = [0, 0, 0];
  Object.values(state.rubric).forEach((v) => { if (v !== '' && v != null) c[+v]++; });
  $('rsum').innerHTML = RLV.map((l, j) => `<span><b>${c[j]}</b>${l}</span>`).reverse().join('') + `<span><b>${RUB.length - c[0] - c[1] - c[2]}</b>Not rated</span>`;
}
$('rub').addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.rb == null) return;
  if (!loadedFor) { t.value = ''; openAuth(session.user ? 'profile' : 'signin'); return; }
  if (t.value === '') delete state.rubric[t.dataset.rb]; else state.rubric[t.dataset.rb] = +t.value;
  rub(); change();
});

function fill() {
  document.querySelectorAll('[data-k]').forEach((el) => { el.value = state[el.dataset.k] ?? ''; });
  document.querySelectorAll('[data-arr]').forEach((el) => { el.checked = state[el.dataset.arr].includes(el.value); });
  $('tlStart').value = state.start || '';
  $('rqHints').innerHTML = hints(state.rq1);
  srcs(); fmtChecks(); rub(); tl(); drawArc();
}

/* ---------- export ---------- */
function planText() {
  const s = state, f = FORMATS[s.format];
  const L = [`GRADUATE PROJECT PLAN — ${session.profile?.name || ''}`, `Format: ${formatName(s.format) || 'Not chosen'}`, '', `TOPIC: ${s.topic}`, '', `RESEARCH QUESTION: ${s.rq1}`];
  if (s.rq2) L.push(`Sub-question: ${s.rq2}`);
  L.push(`Why it matters: ${s.why}`, '', 'LITERATURE REVIEW');
  s.sources.filter((x) => x.c).forEach((x) => L.push(`- ${x.c}${x.f ? ' | Finding: ' + x.f : ''}${x.t ? ' | Themes: ' + x.t : ''}`));
  L.push(`Themes: ${s.themes}`, '', 'IMPLEMENTATION', `Path: ${s.path}`, `Context: ${s.context}`, `Plan: ${s.plan}`, `Evidence: ${s.data.join('; ')}`, `Permissions: ${s.perms.join('; ')}`, '', `FINDINGS: ${s.findings}`, `ANALYSIS: ${s.analysis}`, `IMPLICATIONS: ${s.implications}`, `LIMITATIONS: ${s.limitations}`);
  if (f) { const c = s.checks[s.format] || []; L.push('', 'CHECKLIST'); f.checks.forEach((x, i) => L.push(`[${c.includes(i) ? 'x' : ' '}] ${x}`)); }
  const p = progress(s);
  L.push('', `Progress: ${STAGES.map((st, i) => st[0] + ' ' + Math.round(p[i] * 100) + '%').join(', ')}`);
  if (s.notes) L.push('', `QUESTIONS FOR MY ADVISOR: ${s.notes}`);
  return L.join('\n');
}
$('copyPlan').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(planText()); $('toolMsg').textContent = 'Plan copied. Paste it into an email or document.'; }
  catch { $('toolMsg').textContent = 'Copying was blocked by your browser. Use Download as text instead.'; }
});
$('dlPlan').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([planText()], { type: 'text/plain' }));
  a.download = 'graduate-project-plan.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

/* ---------- saving ---------- */
function change(redraw = true) {
  if (redraw) drawArc();
  if (!loadedFor) return;
  clearTimeout(saveTimer);
  if (session.profile?.role !== 'student') { $('saveMsg').textContent = STAFF_MSG; return; }
  $('saveMsg').textContent = 'Unsaved changes…';
  saveTimer = setTimeout(save, 1000);
}
async function save(retry = true) {
  clearTimeout(saveTimer);
  if (!session.user || !session.profile || loadedFor !== session.user.uid) return;
  const p = session.profile;
  if (p.role !== 'student') { $('saveMsg').textContent = STAFF_MSG; return; }
  const payload = { ...state, ownerId: session.user.uid, ownerName: p.name, ownerEmail: p.email || session.user.email || '', classId: p.classId || '', professorId: p.professorId || '', updatedAt: serverTimestamp() };
  $('saveMsg').textContent = 'Saving…';
  try {
    await setDoc(doc(db, 'plans', session.user.uid), payload);
    $('saveMsg').textContent = 'Saved to your account';
  } catch (e) {
    // The class link may have just changed (for example, an administrator moved you). Reload it and retry once.
    if (retry && e?.code === 'permission-denied') {
      try { const u = await getDoc(doc(db, 'users', session.user.uid)); if (u.exists()) session.profile = { id: u.id, ...u.data() }; } catch {}
      return save(false);
    }
    $('saveMsg').textContent = 'Not saved. ' + friendly(e) + ' Your work is still on this page; keep it open and try again.';
  }
}
addEventListener('beforeunload', (e) => { if (saveTimer) { save(); e.preventDefault(); } });

/* ---------- class membership ---------- */
async function className(id) {
  if (!id) return null;
  if (!classCache[id]) { try { const s = await getDoc(doc(db, 'classes', id)); classCache[id] = s.exists() ? s.data() : { name: 'Removed class' }; } catch { classCache[id] = { name: 'your class' }; } }
  return classCache[id];
}
const joinForm = (label) => `<div class="joinrow" id="joinForm" role="group" aria-label="Join a class"><label for="joinCode" style="margin:0">${label}</label><input id="joinCode" maxlength="6" autocomplete="off" placeholder="K7M2QX"><button type="button" id="joinBtn">Join</button></div>`;
async function renderClass() {
  const p = session.profile, el = $('plClass');
  if (!p) { el.innerHTML = ''; return; }
  if (p.role === 'pending') { el.innerHTML = '<div class="banner"><p>Your professor account is waiting for an administrator\'s approval. You can explore the guide and planner while you wait.</p></div>'; return; }
  if (p.role === 'professor' || p.role === 'admin') { el.innerHTML = '<div class="banner"><p>You\'re signed in as a professor. Your students\' plans are on your dashboard.</p><a class="btn" href="dashboard.html">Open dashboard</a></div>'; return; }
  if (!p.classId) {
    el.innerHTML = `<div class="banner"><p>Join your professor's class so they can follow your plan and leave feedback.</p>${joinForm('Class code')}<p class="err" id="joinErr" role="alert" style="flex-basis:100%;margin:0"></p></div>`;
  } else {
    const c = await className(p.classId);
    el.innerHTML = `<div class="banner"><p>Shared with <strong>${esc(c?.professorName || 'your professor')}</strong>, ${esc(c?.name || '')}${c?.term ? ' (' + esc(c.term) + ')' : ''}.</p><div><button type="button" class="ghost" id="chgClass">Change class</button> <button type="button" class="ghost" id="leaveClass">Leave class</button></div><div id="chgWrap" hidden style="flex-basis:100%">${joinForm('New class code')}</div><p class="err" id="joinErr" role="alert" style="flex-basis:100%;margin:0"></p></div>`;
    $('chgClass').onclick = () => { $('chgWrap').hidden = false; $('joinCode').focus(); };
    $('leaveClass').onclick = async (e) => {
      const b = e.currentTarget;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Yes, leave this class'; return; }
      try { await updateDoc(doc(db, 'users', session.user.uid), { classId: '', professorId: '' }); }
      catch (x) { $('joinErr').textContent = friendly(x); }
    };
  }
  const join = async () => {
    $('joinErr').textContent = '';
    try {
      const c = await getClass($('joinCode').value);
      classCache[c.id] = c;
      await updateDoc(doc(db, 'users', session.user.uid), { classId: c.id, professorId: c.professorId });
    } catch (x) { $('joinErr').textContent = friendly(x); }
  };
  $('joinBtn').onclick = join;
  $('joinCode').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } };
}

/* ---------- feedback ---------- */
function watchFeedback(uid) {
  fbUnsub?.();
  fbUnsub = onSnapshot(collection(db, 'plans', uid, 'feedback'), (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (tsDate(b.createdAt)?.getTime() || 0) - (tsDate(a.createdAt)?.getTime() || 0));
    $('plFbWrap').hidden = !items.length;
    const open = items.filter((x) => !x.resolved).length;
    $('fbBadge').hidden = !open; $('fbBadge').textContent = open;
    $('plFb').innerHTML = items.map((x) => `<article class="${x.resolved ? 'done' : ''}"><header><b>${esc(x.authorName)}</b><span>${esc(SECTIONS[x.section] || 'General')}</span><span>${esc(fmtDate(x.createdAt, true))}</span></header><p>${esc(x.text)}</p><label><input type="checkbox" data-fb="${esc(x.id)}" ${x.resolved ? 'checked' : ''}> I've addressed this</label></article>`).join('');
  }, () => { $('plFbWrap').hidden = true; });
}
$('plFb').addEventListener('change', async (e) => {
  const id = e.target.dataset.fb;
  if (!id) return;
  try { await updateDoc(doc(db, 'plans', session.user.uid, 'feedback', id), { resolved: e.target.checked }); }
  catch (x) { e.target.checked = !e.target.checked; $('toolMsg').textContent = friendly(x); }
});

/* ---------- session ---------- */
$('gateIn').onclick = () => openAuth('signin');
$('gateUp').onclick = () => openAuth('signup');

watchSession(async (s) => {
  session = s;
  renderAccount($('acct'), s, 'guide');
  if (s.unconfigured) { $('gateMsg').textContent = 'Accounts aren\'t set up on this site yet, so the planner is unavailable.'; $('gateBtns').hidden = true; return; }
  if (!s.user || !s.profile) {
    if (saveTimer && loadedFor) await save();
    $('plGate').hidden = false; $('pl').hidden = true;
    fbUnsub?.(); fbUnsub = null;
    if (!s.user && loadedFor) { loadedFor = null; loadingFor = null; state = normalize(); fill(); $('saveMsg').textContent = ''; }
    return;
  }
  $('plGate').hidden = true; $('pl').hidden = false;
  renderClass();
  const link = (s.profile.classId || '') + '|' + (s.profile.professorId || '');
  if (loadedFor === s.user.uid) {
    if (link !== lastLink) { lastLink = link; save(); }
    return;
  }
  if (loadingFor === s.user.uid) return;
  loadingFor = s.user.uid;
  $('plf').disabled = true; $('saveMsg').textContent = 'Loading your plan…';
  try {
    const snap = await getDoc(doc(db, 'plans', s.user.uid));
    state = normalize(snap.exists() ? snap.data() : {});
    loadedFor = s.user.uid; lastLink = link;
    fill(); $('plf').disabled = false;
    $('saveMsg').textContent = s.profile.role !== 'student' ? STAFF_MSG : snap.exists() ? 'Saved to your account' : 'Start filling in your plan; it saves as you type.';
    const d = snap.exists() ? snap.data() : null;
    if (!d || d.classId !== (s.profile.classId || '') || d.professorId !== (s.profile.professorId || '')) save();
  } catch (e) {
    loadingFor = null;
    $('saveMsg').textContent = 'Couldn\'t load your plan. ' + friendly(e) + ' Reload the page to try again.';
  }
  watchFeedback(s.user.uid);
});

fill(); qb();
