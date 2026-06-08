/**
 * Firebase Admin initialization.
 *
 * Used to verify the Firebase ID token a client sends, so the backend can
 * trust *who* the user is before issuing its own session JWT. Without this,
 * anyone could request a token for any email (account takeover).
 *
 * Requires these env vars (from a Firebase service account JSON):
 *   FIREBASE_PROJECT_ID
 *   FIREBASE_CLIENT_EMAIL
 *   FIREBASE_PRIVATE_KEY   (keep the \n escapes; we unescape them below)
 *
 * If they are not set, `isConfigured` is false. In production the auth routes
 * refuse to issue tokens in that state; in development they fall back to a
 * clearly-warned insecure path so local work is not blocked.
 */
const admin = require("firebase-admin");

const {
  FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY,
} = process.env;

const isConfigured = Boolean(
  FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY
);

if (isConfigured && !admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      // Env files store the key with literal "\n"; convert back to real newlines.
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    }),
  });
}

/**
 * Verify a Firebase ID token and return the decoded payload.
 * Throws if the token is missing/invalid, so callers can 401.
 */
async function verifyFirebaseToken(idToken) {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Firebase ID token");
  }
  return admin.auth().verifyIdToken(idToken);
}

module.exports = {
  admin,
  isConfigured,
  verifyFirebaseToken,
};
