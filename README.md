# Sitee

Sitee is a responsive website builder built with React, Vite and Firebase.

## Firebase project

Sitee uses its dedicated Firebase project **convexllc-sitee**.

The Firebase Web App configuration is already included as public client configuration in `src/firebase.js`. You can override it with Vite environment variables using `.env.example` as a template. Firebase web API keys identify the web app; access control must be enforced with Firebase Authentication and Firestore Security Rules.

## Setup

1. Install dependencies with `npm install`.
2. Enable Email/Password, Google, GitHub and Microsoft providers in Firebase Authentication.
3. Create a Cloud Firestore database in **convexllc-sitee**.
4. Deploy the included Firestore rules: `firebase deploy --only firestore:rules --project convexllc-sitee`.
5. Add your deployed domain to Firebase Authentication → Settings → Authorized domains.
6. Run `npm run dev`.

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