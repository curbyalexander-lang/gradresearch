// Security rules tests. Run with:  npm install  then  npm run test:rules
// (Needs Java 11+; the Firebase CLI starts a local Firestore emulator.)
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment, assertSucceeds, assertFails,
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, addDoc, deleteDoc,
} from 'firebase/firestore';

let env;
const ADMIN = 'admin1', PA = 'profA', PB = 'profB', PEND = 'pend1';
const S1 = 'stu1', S2 = 'stu2', S3 = 'stu3';
const CA = 'AAA111', CB = 'BBB222', CLOSED = 'CLS333';

const as = (uid, email = `${uid}@tcu.edu`) => env.authenticatedContext(uid, { email }).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const user = (name, role, classId = '', professorId = '') =>
  ({ name, email: `${name}@tcu.edu`, role, classId, professorId, createdAt: 1 });
const plan = (uid, classId, professorId) =>
  ({ ownerId: uid, ownerName: uid, classId, professorId, rq1: 'How does X affect Y?', updatedAt: 1 });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-gradproject',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
after(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', ADMIN), user(ADMIN, 'admin'));
    await setDoc(doc(db, 'users', PA), user(PA, 'professor'));
    await setDoc(doc(db, 'users', PB), user(PB, 'professor'));
    await setDoc(doc(db, 'users', PEND), user(PEND, 'pending'));
    await setDoc(doc(db, 'users', S1), user(S1, 'student', CA, PA));
    await setDoc(doc(db, 'users', S2), user(S2, 'student', CB, PB));
    await setDoc(doc(db, 'classes', CA), { name: 'A', term: 'Spring', professorId: PA, professorName: 'A', open: true, createdAt: 1 });
    await setDoc(doc(db, 'classes', CB), { name: 'B', term: 'Spring', professorId: PB, professorName: 'B', open: true, createdAt: 1 });
    await setDoc(doc(db, 'classes', CLOSED), { name: 'C', term: 'Spring', professorId: PA, professorName: 'A', open: false, createdAt: 1 });
    await setDoc(doc(db, 'plans', S1), plan(S1, CA, PA));
    await setDoc(doc(db, 'plans', S2), plan(S2, CB, PB));
  });
});

// ---- sign-up ----
test('new user can create a student profile for themselves', async () => {
  await assertSucceeds(setDoc(doc(as(S3), 'users', S3), user(S3, 'student')));
});
test('new user can request a professor account (pending)', async () => {
  await assertSucceeds(setDoc(doc(as(S3), 'users', S3), user(S3, 'pending')));
});
test('new user cannot make themselves a professor or admin', async () => {
  await assertFails(setDoc(doc(as(S3), 'users', S3), user(S3, 'professor')));
  await assertFails(setDoc(doc(as(S3), 'users', S3), user(S3, 'admin')));
});
test('nobody can create a profile for someone else', async () => {
  await assertFails(setDoc(doc(as(S3), 'users', 'other'), user('other', 'student')));
});
test('signed-out visitors can read nothing', async () => {
  await assertFails(getDoc(doc(anon(), 'plans', S1)));
  await assertFails(getDoc(doc(anon(), 'classes', CA)));
});

// ---- joining a class ----
test('student can join an open class with its real professor', async () => {
  await assertSucceeds(setDoc(doc(as(S3), 'users', S3), user(S3, 'student', CA, PA)));
});
test('student cannot attach themselves to a different professor', async () => {
  await assertFails(setDoc(doc(as(S3), 'users', S3), user(S3, 'student', CA, PB)));
});
test('student cannot join a closed class', async () => {
  await assertFails(setDoc(doc(as(S3), 'users', S3), user(S3, 'student', CLOSED, PA)));
});
test('student can switch classes and leave a class', async () => {
  await assertSucceeds(updateDoc(doc(as(S1), 'users', S1), { classId: CB, professorId: PB }));
  await assertSucceeds(updateDoc(doc(as(S1), 'users', S1), { classId: '', professorId: '' }));
});
test('student cannot change their own role or email', async () => {
  await assertFails(updateDoc(doc(as(S1), 'users', S1), { role: 'professor' }));
  await assertFails(updateDoc(doc(as(S1), 'users', S1), { email: 'x@tcu.edu' }));
});

// ---- classes ----
test('professor can create a class for themselves', async () => {
  await assertSucceeds(setDoc(doc(as(PA), 'classes', 'NEW444'),
    { name: 'N', term: 'Fall', professorId: PA, professorName: 'A', open: true, createdAt: 1 }));
});
test('professor cannot create a class for another professor', async () => {
  await assertFails(setDoc(doc(as(PA), 'classes', 'NEW444'),
    { name: 'N', term: 'Fall', professorId: PB, professorName: 'B', open: true, createdAt: 1 }));
});
test('pending users and students cannot create classes', async () => {
  const c = { name: 'N', term: 'Fall', professorId: PEND, professorName: 'P', open: true, createdAt: 1 };
  await assertFails(setDoc(doc(as(PEND), 'classes', 'NEW444'), c));
  await assertFails(setDoc(doc(as(S1), 'classes', 'NEW555'), { ...c, professorId: S1 }));
});
test('class codes must be 6 capital letters or digits', async () => {
  await assertFails(setDoc(doc(as(PA), 'classes', 'bad'),
    { name: 'N', term: 'Fall', professorId: PA, professorName: 'A', open: true, createdAt: 1 }));
});
test('admin can create a class for a professor', async () => {
  await assertSucceeds(setDoc(doc(as(ADMIN), 'classes', 'ADM555'),
    { name: 'N', term: 'Fall', professorId: PB, professorName: 'B', open: true, createdAt: 1 }));
});
test('a class can never be handed to a different professor in place', async () => {
  await assertFails(updateDoc(doc(as(PA), 'classes', CA), { professorId: PB }));
  await assertFails(updateDoc(doc(as(ADMIN), 'classes', CA), { professorId: PB }));
});
test('professor can close their class but not someone else\'s', async () => {
  await assertSucceeds(updateDoc(doc(as(PA), 'classes', CA), { open: false }));
  await assertFails(updateDoc(doc(as(PA), 'classes', CB), { open: false }));
});
test('professor lists only their own classes', async () => {
  await assertSucceeds(getDocs(query(collection(as(PA), 'classes'), where('professorId', '==', PA))));
  await assertFails(getDocs(collection(as(PA), 'classes')));
});

// ---- plans ----
test('student reads and writes their own plan', async () => {
  await assertSucceeds(getDoc(doc(as(S1), 'plans', S1)));
  await assertSucceeds(setDoc(doc(as(S1), 'plans', S1), plan(S1, CA, PA)));
});
test('student cannot read another student\'s plan', async () => {
  await assertFails(getDoc(doc(as(S1), 'plans', S2)));
});
test('student cannot point their plan at another professor', async () => {
  await assertFails(setDoc(doc(as(S1), 'plans', S1), plan(S1, CB, PB)));
});
test('student cannot write someone else\'s plan', async () => {
  await assertFails(setDoc(doc(as(S1), 'plans', S2), plan(S2, CB, PB)));
});
test('professor sees their own students\' plans only', async () => {
  await assertSucceeds(getDoc(doc(as(PA), 'plans', S1)));
  await assertFails(getDoc(doc(as(PA), 'plans', S2)));
  await assertSucceeds(getDocs(query(collection(as(PA), 'plans'), where('professorId', '==', PA))));
  await assertFails(getDocs(collection(as(PA), 'plans')));
  await assertFails(getDocs(query(collection(as(PA), 'plans'), where('professorId', '==', PB))));
});
test('professor sees their own students\' profiles only', async () => {
  await assertSucceeds(getDoc(doc(as(PA), 'users', S1)));
  await assertFails(getDoc(doc(as(PA), 'users', S2)));
  await assertSucceeds(getDocs(query(collection(as(PA), 'users'), where('professorId', '==', PA))));
  await assertFails(getDocs(collection(as(PA), 'users')));
});
test('professor cannot edit a student\'s plan or profile', async () => {
  await assertFails(updateDoc(doc(as(PA), 'plans', S1), { rq1: 'changed' }));
  await assertFails(updateDoc(doc(as(PA), 'users', S1), { name: 'changed' }));
});
test('professor can remove their own student from their class', async () => {
  await assertSucceeds(updateDoc(doc(as(PA), 'users', S1), { classId: '', professorId: '' }));
  await assertSucceeds(updateDoc(doc(as(PA), 'plans', S1), { classId: '', professorId: '' }));
});
test('professor cannot remove another professor\'s student', async () => {
  await assertFails(updateDoc(doc(as(PA), 'users', S2), { classId: '', professorId: '' }));
  await assertFails(updateDoc(doc(as(PA), 'plans', S2), { classId: '', professorId: '' }));
});
test('professor cannot move a student into another class or change anything else', async () => {
  await assertFails(updateDoc(doc(as(PA), 'users', S1), { classId: CLOSED, professorId: PA }));
  await assertFails(updateDoc(doc(as(PA), 'users', S1), { classId: '', professorId: '', name: 'x' }));
  await assertFails(updateDoc(doc(as(PA), 'plans', S1), { classId: '', professorId: '', rq1: 'x' }));
});
test('pending users cannot remove students', async () => {
  await assertFails(updateDoc(doc(as(PEND), 'users', S1), { classId: '', professorId: '' }));
});
test('pending professor sees no students', async () => {
  await assertFails(getDocs(query(collection(as(PEND), 'plans'), where('professorId', '==', PEND))));
  await assertFails(getDoc(doc(as(PEND), 'plans', S1)));
});

// ---- feedback ----
const fb = (author) => ({ authorId: author, authorName: author, text: 'Narrow your question.', section: 'question', resolved: false, createdAt: 1 });
test('professor leaves feedback for their own student only', async () => {
  await assertSucceeds(addDoc(collection(as(PA), 'plans', S1, 'feedback'), fb(PA)));
  await assertFails(addDoc(collection(as(PA), 'plans', S2, 'feedback'), fb(PA)));
});
test('students cannot write feedback, even on their own plan', async () => {
  await assertFails(addDoc(collection(as(S1), 'plans', S1, 'feedback'), fb(S1)));
});
test('student reads their own feedback and can only toggle resolved', async () => {
  let id;
  await env.withSecurityRulesDisabled(async (ctx) => {
    id = (await addDoc(collection(ctx.firestore(), 'plans', S1, 'feedback'), fb(PA))).id;
  });
  await assertSucceeds(getDocs(collection(as(S1), 'plans', S1, 'feedback')));
  await assertSucceeds(updateDoc(doc(as(S1), 'plans', S1, 'feedback', id), { resolved: true }));
  await assertFails(updateDoc(doc(as(S1), 'plans', S1, 'feedback', id), { text: 'Looks great!' }));
  await assertFails(deleteDoc(doc(as(S1), 'plans', S1, 'feedback', id)));
  await assertFails(getDocs(collection(as(S2), 'plans', S1, 'feedback')));
  await assertFails(getDocs(collection(as(PB), 'plans', S1, 'feedback')));
});

// ---- admin ----
test('admin reads everything', async () => {
  await assertSucceeds(getDocs(collection(as(ADMIN), 'plans')));
  await assertSucceeds(getDocs(collection(as(ADMIN), 'users')));
  await assertSucceeds(getDocs(collection(as(ADMIN), 'classes')));
});
test('admin approves a professor and reassigns a student', async () => {
  await assertSucceeds(updateDoc(doc(as(ADMIN), 'users', PEND), { role: 'professor' }));
  await assertSucceeds(updateDoc(doc(as(ADMIN), 'users', S1), { classId: CB, professorId: PB }));
  await assertSucceeds(updateDoc(doc(as(ADMIN), 'plans', S1), { classId: CB, professorId: PB }));
});
test('admin cannot attach a student to a class with the wrong professor', async () => {
  await assertFails(updateDoc(doc(as(ADMIN), 'users', S1), { classId: CB, professorId: PA }));
});
test('a professor cannot promote anyone', async () => {
  await assertFails(updateDoc(doc(as(PA), 'users', PEND), { role: 'professor' }));
});
