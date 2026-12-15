# MyBio

MyBio is a profile and link-in-bio app for mybio.cc.cd.

## Features
- Google and email/password authentication
- Profile photo upload
- Unique usernames and public profiles at `/@username`
- Profile descriptions and external links
- Live profile preview

## Firebase project

MyBio uses its own Firebase project: `convexllc-mybio` (separate from Sitee).

The Firebase configuration in `app.js` targets this project. Deploy the MyBio Firestore and Storage rules from the repository root with:

```bash
firebase deploy --only firestore:rules,storage --project convexllc-mybio
```

In Firebase Console, enable Google and Email/Password under Authentication, and add `mybio.cc.cd` to Authentication → Settings → Authorized domains.
