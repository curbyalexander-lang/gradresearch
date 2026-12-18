// ─────────────────────────────────────────────────────────────
//  Settings you edit. See README.md, "Set up Firebase".
// ─────────────────────────────────────────────────────────────

// Paste the web app config from Firebase console → Project settings → General → Your apps.
// (These values are safe to publish; your security rules are what protect the data.)
export const firebaseConfig = {
  apiKey: 'PASTE_API_KEY',
  authDomain: 'your-project.firebaseapp.com',
  projectId: 'your-project',
  storageBucket: 'your-project.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000',
};

// Sign-in methods to show. Turn on the same ones in
// Firebase console → Authentication → Sign-in method.
export const signInOptions = {
  google: true,
  email: true,
};

// Only allow these email domains to create accounts, e.g. ['tcu.edu'].
// Leave empty to allow any address. For a hard guarantee, also turn on
// allowedEmail() in firestore.rules.
export const allowedDomains = [];

export const siteName = 'Graduate Project Guide';
