// Professor and administrator dashboard.
// Professors see only students in their own classes; administrators see everyone.
import {
  db, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where,
  onSnapshot, serverTimestamp, writeBatch,
} from './firebase.js?v=5';
import { $, esc, watchSession, renderAccount, openAuth, friendly, fmtDate, tsDate } from './common.js?v=5';
import { FORMATS, formatName, STAGES, SECTIONS, RUB, RLV, progress, overall, normalize } from './guide-data.js?v=5';

let me = null, isAdmin = false, started = false;
const users = {}, plans = {}, classes = {};
let unsubs = [], fbUnsub = null, fbFor = null;
const VIEWS = ['vStudents', 'vDetail', 'vClasses', 'vPeople'];

const showErr = (e) => { $('dErr').textContent = e ? friendly(e) : ''; };

/* ---------- gate ---------- */
function gate(title, msg, acts = '') {
  VIEWS.forEach((v) => { $(v).hidden = true; });
  $('dtabs').hidden = true;
  $('gate').hidden = false;
  $('gateTitle').textContent = title;
  $('gateMsg').textContent = msg;
  $('gateActs').innerHTML = acts;
}

watchSession((s) => {
  renderAccount($('acct'), s, 'dashboard');
  if (s.unconfigured) return gate('Accounts aren\'t set up yet', 'Add your Firebase settings to js/firebase-config.js. The README explains how.');
  if (!s.user) { stop(); gate('Sign in to see your students', 'This dashboard is for professors and administrators.', '<button type="button" id="gIn">Sign in</button>'); $('gIn').onclick = () => openAuth('signin'); return; }
  if (!s.profile) return gate('Finish setting up your account', 'Complete your profile to continue.');
  const role = s.profile.role;
  if (role !== 'professor' && role !== 'admin') {
    stop();
    return gate(role === 'pending' ? 'Your professor account is awaiting approval' : 'This dashboard is for professors',
      role === 'pending' ? 'An administrator will approve your account. You\'ll see your dashboard here as soon as they do.' : 'Students work in the planner on the guide page.',
      '<a class="btn" href="./#planner">Go to the guide</a>');
  }
  const was = me?.id;
  me = s.profile; isAdmin = role === 'admin';
  if (!started || was !== me.id) start();
  else route();
});

function stop() {
  unsubs.forEach((u) => u()); unsubs = [];
  fbUnsub?.(); fbUnsub = null; fbFor = null;
  for (const o of [users, plans, classes]) for (const k in o) delete o[k];
  started = false;
}

function sub(q, target) {
  unsubs.push(onSnapshot(q, (snap) => {
    for (const k in target) delete target[k];
    snap.docs.forEach((d) => { target[d.id] = { id: d.id, ...d.data() }; });
    showErr(null);
    route();
  }, showErr));
}

function start() {
  stop();
  started = true;
  $('gate').hidden = true;
  $('dtabs').hidden = false;
  document.querySelectorAll('[data-admin]').forEach((el) => { el.hidden = !isAdmin; });
  $('ncProfWrap').hidden = !isAdmin;
  $('dTitle').textContent = isAdmin ? 'Administrator dashboard' : 'Project dashboard';
  $('dSub').textContent = isAdmin ? 'Every student, class and account across all professors.' : 'Your students\' graduate projects. Only you and the site administrator can see them.';
  if (isAdmin) {
    sub(collection(db, 'classes'), classes);
    sub(collection(db, 'users'), users);
    sub(collection(db, 'plans'), plans);
  } else {
    sub(query(collection(db, 'classes'), where('professorId', '==', me.id)), classes);
    sub(query(collection(db, 'users'), where('professorId', '==', me.id)), users);
    sub(query(collection(db, 'plans'), where('professorId', '==', me.id)), plans);
  }
  route();
}

/* ---------- routing ---------- */
addEventListener('hashchange', route);
function route() {
  if (!started) return;
  let h = location.hash.slice(1) || 'students';
  if (h === 'people' && !isAdmin) h = 'students';
  const detail = h.startsWith('student-') ? h.slice(8) : null;
  VIEWS.forEach((v) => { $(v).hidden = true; });
  document.querySelectorAll('.dtabs a').forEach((a) => { if (a.dataset.v === (detail ? 'students' : h)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (detail) { $('vDetail').hidden = false; renderDetail(detail); }
  else {
    fbUnsub?.(); fbUnsub = null; fbFor = null;
    if (h === 'classes') { $('vClasses').hidden = false; renderClasses(); }
    else if (h === 'people') { $('vPeople').hidden = false; renderPeople(); }
    else { $('vStudents').hidden = false; renderStudents(); }
  }
  const pend = Object.values(users).filter((u) => u.role === 'pending').length;
  $('pendBadge').hidden = !(isAdmin && pend); $('pendBadge').textContent = pend;
}

/* ---------- data helpers ---------- */
// Administrators, professors and accounts awaiting professor approval are never listed as students,
// even if they opened the planner while signed in or have a second account with the same email.
const STAFF = new Set(['admin', 'professor', 'pending']);
function students() {
  const ids = new Set();
  const staffEmails = new Set(Object.values(users).filter((u) => STAFF.has(u.role) && u.email).map((u) => u.email.toLowerCase()));
  if (me?.email) staffEmails.add(me.email.toLowerCase());
  const staff = (id, email) => id === me?.id || STAFF.has(users[id]?.role) || (!!email && staffEmails.has(String(email).toLowerCase()));
  Object.values(users).forEach((u) => { if ((u.role === 'student' || !isAdmin) && !staff(u.id, u.email)) ids.add(u.id); });
  Object.entries(plans).forEach(([id, p]) => { if ((!users[id] || users[id].role === 'student') && !staff(id, users[id]?.email || p.ownerEmail)) ids.add(id); });
  return [...ids].map((id) => {
    const u = users[id] || {}, p = plans[id] || null;
    return { id, name: u.name || p?.ownerName || 'Unknown student', email: u.email || p?.ownerEmail || '', classId: u.classId ?? p?.classId ?? '', plan: p };
  });
}
const classLabel = (id) => (id ? (classes[id] ? classes[id].name + (isAdmin && classes[id].professorName ? ' · ' + classes[id].professorName : '') : 'Unknown class') : 'No class');
const daysAgo = (v) => { const d = tsDate(v); return d ? (Date.now() - d.getTime()) / 864e5 : Infinity; };

/* ---------- students list ---------- */
['fClass', 'fSearch', 'fSort'].forEach((id) => $(id).addEventListener('input', renderStudents));
function filtered() {
  const f = $('fClass').value, q = $('fSearch').value.trim().toLowerCase(), sort = $('fSort').value;
  let list = students().filter((s) => (f === '' || (f === '_none' ? !s.classId : s.classId === f)) && (!q || (s.name + ' ' + s.email).toLowerCase().includes(q)));
  const key = { name: (a, b) => a.name.localeCompare(b.name), progress: (a, b) => overall(a.plan) - overall(b.plan), updated: (a, b) => daysAgo(b.plan?.updatedAt) - daysAgo(a.plan?.updatedAt) }[sort];
  return list.sort(key);
}
function renderStudents() {
  const cur = $('fClass').value;
  const cls = Object.values(classes).sort((a, b) => a.name.localeCompare(b.name));
  $('fClass').innerHTML = '<option value="">All classes</option>' + cls.map((c) => `<option value="${esc(c.id)}">${esc(classLabel(c.id))}</option>`).join('') + (isAdmin ? '<option value="_none">No class</option>' : '');
  $('fClass').value = [...$('fClass').options].some((o) => o.value === cur) ? cur : '';
  const list = filtered();
  const all = students();
  const avg = all.length ? Math.round(all.reduce((a, s) => a + overall(s.plan), 0) / all.length) : 0;
  const idle = all.filter((s) => overall(s.plan) === 0).length;
  const week = all.filter((s) => daysAgo(s.plan?.updatedAt) <= 7).length;
  $('figs').innerHTML = `<div><b>${all.length}</b><span>Students</span></div><div><b>${avg}%</b><span>Average progress</span></div><div><b class="${idle ? 'hot' : ''}">${idle}</b><span>Not started</span></div><div><b>${week}</b><span>Worked on it this week</span></div>`;
  $('stuBody').innerHTML = list.map((s) => {
    const p = progress(s.plan), o = overall(s.plan);
    return `<tr class="row" tabindex="0" data-id="${esc(s.id)}"><td><strong>${esc(s.name)}</strong><small>${esc(s.email)}</small></td><td>${esc(classLabel(s.classId))}</td><td>${esc(formatName(s.plan?.format) || '—')}</td><td><div class="pbar"><b>${o}%</b><div class="bar"><i style="width:${o}%"></i></div></div></td><td><div class="mini">${p.map((x, i) => `<i title="${esc(STAGES[i][0])}: ${Math.round(x * 100)}%"><span style="height:${Math.round(x * 100)}%"></span></i>`).join('')}</div></td><td>${esc(fmtDate(s.plan?.updatedAt) || 'Not started')}</td></tr>`;
  }).join('');
  $('stuEmpty').hidden = !!list.length;
  $('stuEmpty').textContent = all.length ? 'No students match these filters.' : (isAdmin ? 'No students have signed up yet.' : 'No students yet. Create a class and share its join code with your students.');
}
const openRow = (e) => { const r = e.target.closest('tr.row'); if (r && (e.type === 'click' || e.key === 'Enter')) location.hash = 'student-' + r.dataset.id; };
$('stuBody').addEventListener('click', openRow);
$('stuBody').addEventListener('keydown', openRow);

$('csvBtn').addEventListener('click', () => {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Name', 'Email', 'Class', 'Format', 'Overall %', ...STAGES.map((s) => s[0] + ' %'), 'Sources', 'Last updated', 'Research question']];
  filtered().forEach((s) => {
    const p = progress(s.plan);
    rows.push([s.name, s.email, classLabel(s.classId), formatName(s.plan?.format), overall(s.plan), ...p.map((x) => Math.round(x * 100)), (s.plan?.sources || []).filter((x) => x?.c).length, fmtDate(s.plan?.updatedAt), s.plan?.rq1 || '']);
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = `graduate-projects-${new Date().toLocaleDateString('en-CA')}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

/* ---------- one student ---------- */
const val = (v) => (String(v ?? '').trim() ? `<dd>${esc(v)}</dd>` : '<dd class="empty">Not yet</dd>');
function renderDetail(id) {
  const s = students().find((x) => x.id === id);
  const el = $('vDetail');
  if (!s) { el.innerHTML = '<a class="back" href="#students">← All students</a><p>This student isn\'t in your classes, or the list is still loading.</p>'; return; }
  const plan = s.plan ? normalize(s.plan) : null, p = progress(plan), o = overall(plan);
  const f = FORMATS[plan?.format];
  const checks = f ? f.checks.map((x, i) => { const done = (plan.checks[plan.format] || []).includes(i); return `<li class="${done ? '' : 'no'}">${done ? '✓' : '○'} ${esc(x)}</li>`; }).join('') : '';
  const rubric = RUB.map((r, i) => { const v = plan?.rubric?.[i]; return `<dt>${esc(RLV[v] || 'Not rated')}</dt><dd>${esc(r)}</dd>`; }).join('');
  const srcRows = (plan?.sources || []).filter((x) => x && (x.c || x.f)).map((x) => `<tr><td>${esc(x.c)}</td><td>${esc(x.f)}</td><td>${esc(x.t)}</td></tr>`).join('');
  const sub = `${esc(s.email)} · ${esc(classLabel(s.classId))}${plan ? ' · Updated ' + esc(fmtDate(plan.updatedAt, true)) : ''}`;
  const stages = STAGES.map((st, i) => `<div><span>${st[0]}</span><b>${Math.round(p[i] * 100)}%</b><div class="bar"><i style="width:${Math.round(p[i] * 100)}%"></i></div></div>`).join('');
  const body = !plan ? '<p>This student hasn\'t started their plan yet.</p>' : `
      <h3>The basics</h3><dl><dt>Format</dt>${val(formatName(plan.format))}<dt>Overall progress</dt><dd>${o}%</dd><dt>Topic</dt>${val(plan.topic)}</dl>
      <h3>Research question</h3><dl><dt>Main question</dt>${val(plan.rq1)}<dt>Sub-question</dt>${val(plan.rq2)}<dt>Why it matters</dt>${val(plan.why)}</dl>
      <h3>Literature review</h3>${srcRows ? `<div class="scroll"><table class="stack"><thead><tr><th>Citation</th><th>Key finding</th><th>Themes</th></tr></thead><tbody>${srcRows}</tbody></table></div>` : '<p class="note">No sources yet.</p>'}<dl style="margin-top:12px"><dt>Themes</dt>${val(plan.themes)}</dl>
      <h3>Implementation</h3><dl><dt>Path</dt>${val(plan.path)}<dt>Context</dt>${val(plan.context)}<dt>Plan</dt>${val(plan.plan)}<dt>Evidence</dt>${val(plan.data.join('; '))}<dt>Permissions</dt>${val(plan.perms.join('; '))}</dl>
      <h3>Findings and meaning</h3><dl><dt>Findings</dt>${val(plan.findings)}<dt>Analysis</dt>${val(plan.analysis)}<dt>Implications</dt>${val(plan.implications)}<dt>Limitations</dt>${val(plan.limitations)}</dl>
      <h3>Deliverable checklist</h3>${checks ? `<ul>${checks}</ul>` : '<p class="note">No format chosen yet.</p>'}
      <h3>Self-check</h3><dl>${rubric}</dl>
      <h3>Timeline and questions</h3><dl><dt>Start date</dt>${val(plan.start)}<dt>Questions for advisor</dt>${val(plan.notes)}</dl>`;

  // Already showing this student with feedback ready: refresh only the read-only parts,
  // so a professor's half-written feedback and focus are never lost.
  const shell = $('dShell');
  if (shell && shell.dataset.id === id && shell.dataset.hasPlan === String(!!plan)) {
    $('dSubLine').innerHTML = sub; $('dStages').innerHTML = stages; $('dBody').innerHTML = body;
    return;
  }

  el.innerHTML = `<div id="dShell" data-id="${esc(id)}" data-has-plan="${!!plan}"><a class="back" href="#students">← All students</a>
  <div class="dhero"><div><h2>${esc(s.name)}</h2><p id="dSubLine">${sub}</p></div>
  ${isAdmin ? `<form id="moveForm" class="ctl" style="margin:0"><div><label for="moveSel">Move to class</label><select id="moveSel"><option value="">No class</option>${Object.values(classes).sort((a, b) => a.name.localeCompare(b.name)).map((c) => `<option value="${esc(c.id)}" ${c.id === s.classId ? 'selected' : ''}>${esc(classLabel(c.id))}</option>`).join('')}</select></div><div class="ctl-btn"><button type="submit" class="ghost">Move</button></div></form>` : ''}</div>
  <div class="stages" id="dStages">${stages}</div>
  <p class="err" id="moveErr" role="alert"></p>
  <div class="dgrid">
    <div class="ro" id="dBody">${body}</div>
    <aside class="fbbox"><h3>Feedback</h3>${plan ? `
      <form id="fbForm"><label for="fbSec" style="margin-top:0">About</label><select id="fbSec">${Object.entries(SECTIONS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <label for="fbText">Your feedback</label><textarea id="fbText" required></textarea><p class="err" id="fbErr" role="alert"></p><button type="submit">Send feedback</button></form>
      <div class="fb" id="fbList"><p class="note">Loading…</p></div>` : '<p class="note">You can leave feedback once the student has started their plan.</p>'}</aside>
  </div></div>`;

  if (isAdmin) $('moveForm').addEventListener('submit', (e) => { e.preventDefault(); moveStudent(s.id, $('moveSel').value, $('moveErr')); });
  if (!plan) return;
  $('fbForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = $('fbText').value.trim();
    if (!text) { $('fbErr').textContent = 'Write your feedback first.'; return; }
    e.submitter && (e.submitter.disabled = true);
    try {
      await addDoc(collection(db, 'plans', id, 'feedback'), { authorId: me.id, authorName: me.name, text, section: $('fbSec').value, resolved: false, createdAt: serverTimestamp() });
      $('fbText').value = ''; $('fbErr').textContent = '';
    } catch (x) { $('fbErr').textContent = friendly(x); }
    finally { e.submitter && (e.submitter.disabled = false); }
  });
  {
    fbUnsub?.(); fbFor = id;
    fbUnsub = onSnapshot(collection(db, 'plans', id, 'feedback'), (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (tsDate(b.createdAt)?.getTime() || Date.now()) - (tsDate(a.createdAt)?.getTime() || Date.now()));
      const list = $('fbList');
      if (!list) return;
      list.innerHTML = items.length ? items.map((x) => `<article class="${x.resolved ? 'done' : ''}"><header><b>${esc(x.authorName)}</b><span>${esc(SECTIONS[x.section] || 'General')}</span><span>${esc(fmtDate(x.createdAt, true))}</span><span>${x.resolved ? 'Student marked addressed' : 'Open'}</span></header><p>${esc(x.text)}</p>${x.authorId === me.id || isAdmin ? `<button type="button" class="linkbtn" data-delfb="${esc(x.id)}">Delete</button>` : ''}</article>`).join('') : '<p class="note">No feedback yet.</p>';
    }, (e) => { const l = $('fbList'); if (l) l.innerHTML = `<p class="err">${esc(friendly(e))}</p>`; });
  }
  $('fbList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-delfb]');
    if (!b) return;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Delete this feedback?'; return; }
    try { await deleteDoc(doc(db, 'plans', id, 'feedback', b.dataset.delfb)); } catch (x) { $('fbErr').textContent = friendly(x); }
  });
}

async function moveStudent(uid, classId, errEl) {
  const c = classId ? classes[classId] : null;
  const link = { classId: c ? c.id : '', professorId: c ? c.professorId : '' };
  try {
    const b = writeBatch(db);
    b.update(doc(db, 'users', uid), link);
    if (plans[uid]) b.update(doc(db, 'plans', uid), link);
    await b.commit();
    if (errEl) errEl.textContent = '';
    return true;
  } catch (x) { if (errEl) errEl.textContent = friendly(x); return false; }
}

/* ---------- classes ---------- */
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => ALPHA[n % ALPHA.length]).join('');

$('newClass').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('ncErr').textContent = '';
  const name = $('ncName').value.trim();
  if (!name) { $('ncErr').textContent = 'Give the class a name.'; return; }
  const profId = isAdmin ? $('ncProf').value : me.id;
  const prof = profId === me.id ? me : users[profId];
  if (!prof) { $('ncErr').textContent = 'Choose a professor.'; return; }
  try {
    let code = '';
    for (let i = 0; i < 5 && !code; i++) { const c = newCode(); if (!(await getDoc(doc(db, 'classes', c))).exists()) code = c; }
    if (!code) throw new Error('retry');
    await setDoc(doc(db, 'classes', code), { name, term: $('ncTerm').value.trim(), professorId: profId, professorName: prof.name, open: true, createdAt: serverTimestamp() });
    $('ncName').value = ''; $('ncTerm').value = '';
  } catch (x) { $('ncErr').textContent = friendly(x); }
});

function renderClasses() {
  if (isAdmin) {
    const cur = $('ncProf').value;
    const profs = Object.values(users).filter((u) => u.role === 'professor' || u.role === 'admin').sort((a, b) => a.name.localeCompare(b.name));
    $('ncProf').innerHTML = profs.map((u) => `<option value="${esc(u.id)}">${esc(u.name)}${u.id === me.id ? ' (you)' : ''}</option>`).join('');
    $('ncProf').value = cur && users[cur] ? cur : me.id;
  }
  const count = {};
  students().forEach((s) => { if (s.classId) count[s.classId] = (count[s.classId] || 0) + 1; });
  const list = Object.values(classes).sort((a, b) => (tsDate(b.createdAt)?.getTime() || Date.now()) - (tsDate(a.createdAt)?.getTime() || Date.now()));
  $('classList').innerHTML = list.length ? list.map((c) => `<article class="${c.open ? '' : 'closed'}"><h3>${esc(c.name)}</h3><p>${esc(c.term || '')}${isAdmin ? (c.term ? ' · ' : '') + esc(c.professorName) : ''}</p>
    <div class="code" aria-label="Join code">${esc(c.id)}</div>
    <p>${count[c.id] || 0} student${count[c.id] === 1 ? '' : 's'} · ${c.open ? 'Open to new students' : 'Closed to new students'}</p>
    <div class="acts"><button type="button" class="ghost" data-copy="${esc(c.id)}">Copy code</button><button type="button" class="ghost" data-toggle="${esc(c.id)}">${c.open ? 'Close to new students' : 'Reopen'}</button>${isAdmin ? `<button type="button" class="ghost" data-delc="${esc(c.id)}">Delete</button>` : ''}</div>
    <p class="err" data-cerr="${esc(c.id)}" role="alert"></p></article>`).join('') : '<p class="note">No classes yet. Create one above, then give its code to your students.</p>';
}
$('classList').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const err = (id, x) => { const p = $('classList').querySelector(`[data-cerr="${CSS.escape(id)}"]`); if (p) p.textContent = friendly(x); };
  if (b.dataset.copy) {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy code'; }, 1500); } catch { b.textContent = b.dataset.copy; }
  } else if (b.dataset.toggle) {
    const c = classes[b.dataset.toggle];
    try { await updateDoc(doc(db, 'classes', c.id), { open: !c.open }); } catch (x) { err(c.id, x); }
  } else if (b.dataset.delc) {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Delete? Students stay linked to the professor'; return; }
    try { await deleteDoc(doc(db, 'classes', b.dataset.delc)); } catch (x) { err(b.dataset.delc, x); }
  }
});

/* ---------- people (admin) ---------- */
['pSearch', 'pRole'].forEach((id) => $(id).addEventListener('input', renderPeople));
const ROLES = { student: 'Student', pending: 'Awaiting approval', professor: 'Professor', admin: 'Administrator' };
function renderPeople() {
  if (!isAdmin) return;
  const pend = Object.values(users).filter((u) => u.role === 'pending');
  $('pendList').innerHTML = pend.length ? `<h2>Professor requests</h2><div class="pend">${pend.map((u) => `<article><p><strong>${esc(u.name)}</strong> <small>${esc(u.email)} · asked ${esc(fmtDate(u.createdAt))}</small></p><div class="acts" style="margin:0"><button type="button" data-approve="${esc(u.id)}">Approve as professor</button><button type="button" class="ghost" data-deny="${esc(u.id)}">Make a student account</button></div></article>`).join('')}</div>` : '';
  const q = $('pSearch').value.trim().toLowerCase(), r = $('pRole').value;
  const cls = Object.values(classes).sort((a, b) => a.name.localeCompare(b.name));
  const list = Object.values(users).filter((u) => (!r || u.role === r) && (!q || ((u.name || '') + ' ' + (u.email || '')).toLowerCase().includes(q))).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  $('peopleBody').innerHTML = list.map((u) => `<tr><td><strong>${esc(u.name)}</strong>${u.id === me.id ? ' <span class="chipx">You</span>' : ''}</td><td>${esc(u.email)}</td>
    <td><select data-role="${esc(u.id)}" aria-label="Role for ${esc(u.name)}" ${u.id === me.id ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
    <td>${u.role === 'student' ? `<select data-cls="${esc(u.id)}" aria-label="Class for ${esc(u.name)}"><option value="">No class</option>${cls.map((c) => `<option value="${esc(c.id)}" ${c.id === u.classId ? 'selected' : ''}>${esc(classLabel(c.id))}</option>`).join('')}</select>` : '—'}</td>
    <td>${esc(fmtDate(u.createdAt))}</td></tr>`).join('');
}
async function setRole(uid, role) {
  const u = users[uid];
  const patch = { role };
  if (role !== 'student' && (u.classId || u.professorId)) Object.assign(patch, { classId: '', professorId: '' });
  try {
    const b = writeBatch(db);
    b.update(doc(db, 'users', uid), patch);
    if (patch.classId === '' && plans[uid]) b.update(doc(db, 'plans', uid), { classId: '', professorId: '' });
    await b.commit();
    $('peopleMsg').textContent = `${u.name} is now: ${ROLES[role]}.`;
  } catch (x) { $('peopleMsg').textContent = friendly(x); renderPeople(); }
}
$('vPeople').addEventListener('click', (e) => {
  const a = e.target.closest('[data-approve]'), d = e.target.closest('[data-deny]');
  if (a) setRole(a.dataset.approve, 'professor');
  if (d) setRole(d.dataset.deny, 'student');
});
$('peopleBody').addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.role) setRole(t.dataset.role, t.value);
  if (t.dataset.cls) {
    const ok = await moveStudent(t.dataset.cls, t.value, $('peopleMsg'));
    if (ok) $('peopleMsg').textContent = `${users[t.dataset.cls]?.name || 'Student'} moved to ${classLabel(t.value)}.`;
  }
});
