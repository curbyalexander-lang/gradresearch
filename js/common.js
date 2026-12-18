// Shared helpers: escaping, dates, the sign-in dialog, session watching, account bar.
import {
  auth, db, configured, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, GoogleAuthProvider, signInWithPopup,
  sendPasswordResetEmail, doc, getDoc, setDoc, onSnapshot, serverTimestamp,
} from './firebase.js?v=8';
import { signInOptions, allowedDomains } from './firebase-config.js?v=8';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const tsDate = (v) => (v && typeof v.toDate === 'function' ? v.toDate() : typeof v === 'number' ? new Date(v) : null);
export const fmtDate = (v, time = false) => {
  const d = tsDate(v);
  if (!d) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', ...(time ? { hour: 'numeric', minute: '2-digit' } : {}) });
};

export function friendly(e) {
  const c = e?.code || e?.message || '';
  const map = {
    'auth/invalid-credential': 'That email and password don\'t match an account.',
    'auth/wrong-password': 'That email and password don\'t match an account.',
    'auth/user-not-found': 'That email and password don\'t match an account.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/email-already-in-use': 'An account already uses that email. Try signing in instead.',
    'auth/weak-password': 'Use a password of at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
    'auth/network-request-failed': 'You appear to be offline. Check your connection.',
    'permission-denied': 'You don\'t have permission to do that.',
    code: 'We couldn\'t find that class code. Check it with your professor.',
    closed: 'That class isn\'t accepting new students. Ask your professor to open it.',
    domain: 'Please use your university email address.',
    name: 'Enter your name.',
  };
  return map[c] || 'Something went wrong. Please try again.';
}

// Label stacked table cells on phones.
new MutationObserver(() => {
  for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
    let i = 0, p = c;
    while ((p = p.previousElementSibling)) i += p.colSpan;
    c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || '';
  }
}).observe(document, { childList: true, subtree: true });

// ---------- classes ----------
export async function getClass(code) {
  code = String(code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('code');
  const snap = await getDoc(doc(db, 'classes', code));
  if (!snap.exists()) throw new Error('code');
  const c = snap.data();
  if (!c.open) throw new Error('closed');
  return { id: code, ...c };
}

const domainOk = (email) => !allowedDomains.length || allowedDomains.some((d) => String(email).toLowerCase().endsWith('@' + d.toLowerCase()));

let creating = false;
async function createProfile(user, { name, role, code }) {
  name = String(name || '').trim();
  if (!name) throw new Error('name');
  if (!domainOk(user.email)) throw new Error('domain');
  let classId = '', professorId = '';
  if (role === 'student' && String(code || '').trim()) {
    const c = await getClass(code);
    classId = c.id; professorId = c.professorId;
  }
  await setDoc(doc(db, 'users', user.uid), {
    name, email: user.email, role: role === 'pending' ? 'pending' : 'student', classId, professorId, createdAt: serverTimestamp(),
  });
}

// ---------- sign-in dialog ----------
let dlg = null, mode = 'signin';
const TITLES = { signin: 'Sign in', signup: 'Create your account', reset: 'Reset your password', profile: 'Finish setting up your account' };
const SUBMITS = { signin: 'Sign in', signup: 'Create account', reset: 'Send reset email', profile: 'Save and continue' };

function buildDialog() {
  document.body.insertAdjacentHTML('beforeend', `
  <dialog class="auth" id="authDlg" aria-labelledby="authTitle">
    <div class="auth-in">
      <button type="button" class="auth-x" id="authX" aria-label="Close">×</button>
      <h2 id="authTitle">Sign in</h2>
      <div class="tabs" role="tablist" id="authTabs" data-show="signin signup">
        <button type="button" role="tab" data-m="signin">Sign in</button>
        <button type="button" role="tab" data-m="signup">Create account</button>
      </div>
      <p class="note" data-show="profile" id="aWho"></p>
      <form id="authForm" novalidate>
        <div data-show="signup profile"><label for="aName">Full name</label><input id="aName" autocomplete="name"></div>
        <div data-show="signin signup reset" data-email><label for="aEmail">Email</label><input id="aEmail" type="email" autocomplete="email"></div>
        <div data-show="signin signup" data-email><label for="aPass">Password</label><input id="aPass" type="password" autocomplete="current-password"></div>
        <div data-show="signup profile"><label>I am a</label>
          <div class="roles">
            <label class="opt"><input type="radio" name="aRole" id="aRoleS" value="student" checked> Student</label>
            <label class="opt"><input type="radio" name="aRole" id="aRoleP" value="pending"> Professor. An administrator approves professor accounts.</label>
          </div>
        </div>
        <div data-show="signup profile" id="aCodeWrap"><label for="aCode">Class code from your professor (optional)</label><input id="aCode" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="K7M2QX"></div>
        <p class="err" id="aErr" role="alert"></p>
        <p class="okmsg" id="aOk" aria-live="polite"></p>
        <button type="submit" class="full-w" id="aSubmit" data-submit>Sign in</button>
      </form>
      <div data-show="signin signup" id="aGoogleWrap"><div class="or" data-email>or</div><button type="button" class="gbtn" id="aGoogle">Continue with Google</button></div>
      <p data-show="signin" data-email style="margin:12px 0 0"><button type="button" class="linkbtn" id="aForgot">Forgot your password?</button></p>
      <p data-show="reset" style="margin:12px 0 0"><button type="button" class="linkbtn" id="aBack">Back to sign in</button></p>
      <p data-show="profile" style="margin:12px 0 0"><button type="button" class="linkbtn" id="aOut">Sign out instead</button></p>
    </div>
  </dialog>`);
  dlg = $('authDlg');
  if (!signInOptions.google) $('aGoogleWrap').remove();
  $('authX').onclick = () => { if (mode === 'profile') return; dlg.close(); };
  dlg.addEventListener('cancel', (e) => { if (mode === 'profile') e.preventDefault(); });
  $('authTabs').onclick = (e) => { const m = e.target.closest('[data-m]')?.dataset.m; if (m) setMode(m); };
  $('aForgot').onclick = () => setMode('reset');
  $('aBack').onclick = () => setMode('signin');
  $('aOut').onclick = async () => { await signOut(auth); dlg.close(); };
  dlg.addEventListener('change', () => { $('aCodeWrap').hidden = $('aRoleP').checked || !shown('aCodeWrap'); });
  $('aGoogle').onclick = async () => {
    msg('');
    try { await signInWithPopup(auth, new GoogleAuthProvider()); if (mode !== 'profile') dlg.close(); }
    catch (e) { if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') msg(friendly(e)); }
  };
  $('authForm').addEventListener('submit', submit);
}
const shown = (id) => ($(id).dataset.show || '').split(' ').includes(mode);
function msg(err, ok = '') { $('aErr').textContent = err; $('aOk').textContent = ok; }

function setMode(m) {
  mode = m;
  msg('');
  $('authTitle').textContent = TITLES[m];
  $('aSubmit').textContent = SUBMITS[m];
  dlg.querySelectorAll('[data-show]').forEach((el) => { el.hidden = !el.dataset.show.split(' ').includes(m); });
  if (!signInOptions.email) dlg.querySelectorAll('[data-email]').forEach((el) => { if (m !== 'reset') el.hidden = true; });
  // With Google only, the form is needed just to finish the profile.
  $('aSubmit').hidden = !signInOptions.email && (m === 'signin');
  $('authTabs').querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.m === m)));
  $('aPass').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
  if (m === 'profile') {
    $('aWho').textContent = `Signed in as ${auth.currentUser?.email || ''}. Tell us who you are to continue.`;
    if (!$('aName').value) $('aName').value = auth.currentUser?.displayName || '';
  }
  $('aCodeWrap').hidden = $('aRoleP').checked || !shown('aCodeWrap');
}

async function submit(e) {
  e.preventDefault();
  msg('');
  const btn = $('aSubmit');
  btn.disabled = true;
  const email = $('aEmail').value.trim(), pass = $('aPass').value;
  const profile = { name: $('aName').value, role: $('aRoleP').checked ? 'pending' : 'student', code: $('aCode').value };
  try {
    if (mode === 'signin') {
      await signInWithEmailAndPassword(auth, email, pass);
      dlg.close();
    } else if (mode === 'signup') {
      if (!profile.name.trim()) throw new Error('name');
      if (!domainOk(email)) throw new Error('domain');
      if (profile.role === 'student' && profile.code.trim()) await getClass(profile.code).catch((x) => { throw x; });
      creating = true;
      const { user } = await createUserWithEmailAndPassword(auth, email, pass);
      try { await createProfile(user, profile); dlg.close(); }
      catch (x) { setMode('profile'); msg(friendly(x)); }
      finally { creating = false; }
    } else if (mode === 'reset') {
      await sendPasswordResetEmail(auth, email);
      msg('', 'If an account uses that email, a reset link is on its way.');
    } else if (mode === 'profile') {
      await createProfile(auth.currentUser, profile);
      dlg.close();
    }
  } catch (x) { creating = false; msg(friendly(x)); }
  finally { btn.disabled = false; }
}

export function openAuth(m = 'signin') {
  if (!configured) return;
  if (!dlg) buildDialog();
  setMode(m);
  if (!dlg.open) dlg.showModal();
}

// ---------- session ----------
// Calls cb({ user, profile }) whenever sign-in state or the user's profile changes.
export function watchSession(cb) {
  if (!configured) {
    document.body.insertAdjacentHTML('afterbegin', '<div class="setup">Accounts aren\'t connected yet. Add your Firebase settings to <code>js/firebase-config.js</code>; the README explains how.</div>');
    cb({ user: null, profile: null, unconfigured: true });
    return;
  }
  let unsub = null;
  onAuthStateChanged(auth, (user) => {
    unsub?.(); unsub = null;
    if (!user) { cb({ user: null, profile: null }); return; }
    unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      const profile = snap.exists() ? { id: snap.id, ...snap.data() } : null;
      if (!profile && !creating) openAuth('profile');
      if (profile && dlg?.open && mode === 'profile') dlg.close();
      cb({ user, profile });
    }, (err) => cb({ user, profile: null, error: err }));
  });
}

const ROLE_LABEL = { admin: 'Administrator', professor: 'Professor', pending: 'Professor (awaiting approval)' };
export function renderAccount(el, s, page = 'guide') {
  if (s.unconfigured) { el.innerHTML = ''; return; }
  if (!s.user) {
    el.innerHTML = '<button type="button" id="acctIn">Sign in</button>';
    $('acctIn').onclick = () => openAuth('signin');
    return;
  }
  const p = s.profile || {};
  const staff = p.role === 'professor' || p.role === 'admin';
  el.innerHTML = `<span>${esc(p.name || s.user.email)}</span>${ROLE_LABEL[p.role] ? `<span class="chip">${ROLE_LABEL[p.role]}</span>` : ''}${
    page === 'guide' && staff ? '<a class="btn" href="dashboard.html">Dashboard</a>' : ''}${
    page === 'dashboard' ? '<a class="btn ghost" href="./">Guide</a>' : ''}<button type="button" class="ghost" id="acctOut">Sign out</button>`;
  $('acctOut').onclick = () => signOut(auth);
}
