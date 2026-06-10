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

/**
 * Resolve the Firebase service account credentials from the environment.
 *
 * Two supported formats (checked in order):
 *
 *   1. FIREBASE_SERVICE_ACCOUNT_BASE64  ← RECOMMENDED for Vercel/Netlify
 *      The entire service-account JSON file, Base64-encoded into one line.
 *      This sidesteps the classic "Failed to parse private key" error that
 *      happens when a multi-line PEM key with \n escapes is pasted into a
 *      hosting dashboard's env field.
 *
 *   2. FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 *      The three fields separately (private key keeps its \n escapes).
 */
function loadServiceAccount() {
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (b64) {
    try {
      const json = Buffer.from(b64, "base64").toString("utf8");
      return JSON.parse(json);
    } catch (err) {
      console.error(
        "[firebase] FIREBASE_SERVICE_ACCOUNT_BASE64 is set but could not be decoded/parsed:",
        err.message
      );
      return null;
    }
  }

  const {
    FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY,
  } = process.env;

  if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
    return {
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      // Env files store the key with literal "\n"; convert back to real newlines.
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

const serviceAccount = loadServiceAccount();
const isConfigured = Boolean(serviceAccount);

if (isConfigured && !admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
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
