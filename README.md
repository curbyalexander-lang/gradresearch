# Graduate Project Guide

A guide and planner for the graduate-level project in clinical teaching, with accounts for students, professors and an administrator.

- **Students** sign in, work in their planner (it saves as they type), join their professor's class with a 6-character code, and read and resolve feedback.
- **Professors** create classes, share the join codes, follow each student's progress, read their plans, and leave feedback. They see only students in their own classes.
- **The administrator** sees every student, class and account. They approve professor accounts, change roles, create classes for any professor, and move students between classes.

The site is static (plain HTML, CSS and JavaScript, no build step), so it runs on GitHub Pages. Accounts and data live in Firebase (Authentication + Cloud Firestore). The free Spark plan is enough.

---

## Set up Firebase (about 15 minutes)

1. **Create a project.** Go to <https://console.firebase.google.com>, choose *Add project*, and follow the steps. Google Analytics is optional.
2. **Register a web app.** In *Project settings → General → Your apps*, click the web icon (`</>`), give it a name, and skip hosting. Copy the `firebaseConfig` values into **`js/firebase-config.js`**.
3. **Turn on sign-in.** In *Build → Authentication → Sign-in method*, enable **Email/Password** and **Google**. If you only want one of them, set the other to `false` in `signInOptions` in `js/firebase-config.js`.
4. **Allow your GitHub Pages domain.** In *Authentication → Settings → Authorized domains*, add `YOUR-USERNAME.github.io`. If you skip this, Google sign-in fails on the live site.
5. **Create the database.** In *Build → Firestore Database*, click *Create database*, choose a location, and start in **production mode**.
6. **Publish the security rules.** Open the *Rules* tab, replace everything with the contents of **`firestore.rules`**, and click *Publish*. These rules enforce who sees what, so don't skip this step.

## Put it on GitHub Pages

1. Create a repository and upload every file in this folder, keeping the `css/`, `js/` and `tests/` folders.
2. In the repository, go to *Settings → Pages*, set *Source* to **Deploy from a branch**, and choose `main` and `/ (root)`.
3. After a minute or two the site is live at `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.

## Make yourself the administrator

1. Open the live site, click **Sign in → Create account**, and sign up. Choose *Student* for now.
2. In the Firebase console, open *Firestore Database → Data → users*. Find the document with your email.
3. Click the `role` field, change `student` to `admin`, and save.
4. Reload the site. A **Dashboard** button now appears at the top.

For safety, nobody can make themselves an administrator from the website. Only you can, in the console, or another administrator can on the dashboard's People tab.

## Day-to-day use

| Who | What they do |
|---|---|
| Professor | Signs up and chooses **Professor**. The account waits as *Awaiting approval*. |
| You | Open **Dashboard → People** and click **Approve as professor**. |
| Professor | Opens **Dashboard → Classes**, creates a class, and gives the code to students (in D2L, for example). |
| Student | Creates an account, enters the class code (at sign-up or later in the planner), and works in the planner. |
| Professor | Opens **Dashboard → Students**, clicks a student, reads the plan, and leaves feedback. **Download CSV** exports the roster with progress. |
| Student | Sees the feedback at the top of the planner and checks *I've addressed this*. |

Other notes:

- **Closing a class** (*Close to new students*) stops new joins. Students already in it stay.
- **Moving a student:** administrators use the class menu on the People tab or on the student's page. The student's plan moves with them, and the previous professor no longer sees it.
- **Deleting a class** (administrator only) doesn't unlink its students. They stay with the same professor until moved.
- **Removing an account:** delete the user under *Authentication → Users*, then delete their documents under `users` and `plans` in Firestore.

## Optional: limit accounts to university email

In `js/firebase-config.js`, set `allowedDomains: ['tcu.edu']`. To enforce it on the server too, uncomment `allowedEmail()` in `firestore.rules` and add `&& allowedEmail()` to the `users` create rule. Then publish the rules again.

## Who can see what

| | Own plan | Students in own classes | Everyone |
|---|---|---|---|
| Student | read and edit | none | none |
| Professor awaiting approval | read and edit | none | none |
| Professor | read and edit | read plans, leave feedback | none |
| Administrator | read and edit | all | read everything, manage roles and classes |

Professors can remove their own students from their own classes (from the class page), but can't move students into other classes. Professors can't edit students' plans. Students can't edit feedback; they can only mark it addressed. The rules check that a student's plan always points to the same professor as their class, so nobody can attach their work to a professor they haven't joined.

**Student data:** plans are student work stored in your Firebase project. Check with TCU's IT or privacy office whether storing it there needs approval, and tell students what is saved and who can see it.

## Test the security rules (optional)

You need Node.js 18+ and Java 11+.

```bash
npm install
npm run test:rules
```

This starts a local Firestore emulator and runs `tests/rules.test.mjs`. The tests cover every boundary above: for example, a professor reading another professor's student, a student promoting themselves, or a student joining a closed class.

## Editing the content

- **Guide text** (requirements, formats, the component guides, FAQ): `index.html`
- **Format descriptions, checklists, data sources, self-check criteria, timeline milestones and feedback categories:** `js/guide-data.js`. Both the student planner and the dashboard read from it.
- **Colors and layout:** `css/site.css`

## Files

```
index.html            Guide and student planner
dashboard.html        Professor and administrator dashboard
css/site.css          Styles for both pages
js/firebase-config.js Your Firebase settings (edit this)
js/firebase.js        Loads Firebase from Google's CDN
js/common.js          Sign-in dialog, account bar, shared helpers
js/guide-data.js      Formats, checklists, criteria, progress scoring
js/student.js         Guide interactions and planner
js/dashboard.js       Dashboard
firestore.rules       Database security rules (paste into Firebase)
firebase.json         Used only by the rules tests
package.json, tests/  Rules tests (optional)
```

## Syncing with Docket (administrator only)

Administrators see a **Docket** tab on the dashboard. Professors never see it.

- **Send classes to Docket:** pick a class, or all classes, and download the file. In Docket, press **Import** and choose it. Each class shows up on Docket's Teaching tab as a course, with its enrolled students and their project format, progress and research question (open a student's record to see it). Importing again updates the same course without touching attendance, submissions or notes.
- **Bring classes in from Docket:** press **Export** in Docket, then choose that file on the Docket tab. Pick which courses to bring in and which class each one goes to (or create a new one). Students are matched by email. You'll see who joins, who has no account yet, and who is in the class here but not on the Docket roster, before anything is saved.

This needs the updated `docket.html` that handles files from this site.
