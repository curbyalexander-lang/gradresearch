// ─────────────────────────────────────────────────────────────
//  Settings you edit. See README.md, "Set up Firebase".
// ─────────────────────────────────────────────────────────────

// Paste the web app config from Firebase console → Project settings → General → Your apps.
// (These values are safe to publish; your security rules are what protect the data.)
export const firebaseConfig = {
  apiKey: 'AIzaSyBynJbixn-7PE-OypnVxbhHV5MDFe-ohV8',
  authDomain: 'grad-research-3199a.firebaseapp.com',
  projectId: 'grad-research-3199a',
  storageBucket: 'grad-research-3199a.firebasestorage.app',
  messagingSenderId: '147232591185',
  appId: '1:147232591185:web:83fb69f4dd133c3b159770',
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
