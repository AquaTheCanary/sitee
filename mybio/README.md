# MyBio

MyBio is a profile and link-in-bio app for mybio.cc.cd.

## Features
- Google and email/password authentication
- Profile photo upload
- Unique usernames and public profiles at `/@username`
- Profile descriptions and external links
- Live profile preview

## Firebase
Uses the `convexllc-sitee` Firebase project. Deploy Firestore and Storage rules from the repository root:

```bash
firebase deploy --only firestore:rules,storage --project convexllc-sitee
```
