# Sitee

Sitee is a responsive website builder built with React, Vite and Firebase.

## Firebase project

This app is configured for the dedicated Firebase project **convexllc-invisible**. It intentionally does not use the shared `convexllc-project` Firebase project.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Add the Firebase Web API key from Firebase Console → Project settings → General → Your apps.
3. Enable Email/Password, Google, GitHub and Microsoft providers in Firebase Authentication.
4. Create a Cloud Firestore database.
5. Deploy the included Firestore rules: `firebase deploy --only firestore:rules --project convexllc-invisible`.
6. Install dependencies and run `npm run dev`.

## Current functionality

- Firebase email/password, Google, GitHub and Microsoft sign-in.
- Persistent browser authentication sessions.
- Per-user website documents in Firestore.
- Dashboard, website creation and deletion.
- Visual editor for page copy, button text and colour palette.
- Desktop, tablet and mobile canvas previews.
- Public publishing to `/s/:slug` through the `publicSites` collection.

## Notes

Firebase Storage is not required for this initial version. Image uploads and production-grade hosting/custom domains are separate follow-up work. The current publishing route serves public site documents through the Sitee app; it does not yet provision independent hosting or custom domains.