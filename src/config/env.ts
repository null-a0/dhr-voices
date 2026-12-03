// Keys that differ per Firebase project come from the environment (.env.local, or the build
// machine), so they are never committed. Next.js copies NEXT_PUBLIC_ values into the built site:
// they are public web keys, protected by Firestore rules and App Check.
import { z } from "zod";

const optionalKey = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const schema = z.object({
  firebaseApiKey: optionalKey,
  firebaseAppId: optionalKey,
  recaptchaSiteKey: optionalKey,
});

// Each variable is named in full: Next.js only inlines `process.env.NEXT_PUBLIC_…` written out literally.
export const env = schema.parse({
  firebaseApiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  firebaseAppId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  recaptchaSiteKey: process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY,
});
