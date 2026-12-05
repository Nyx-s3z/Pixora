# Pixora

A photo and video sharing social platform in the Emnity ecosystem.

## Stage 1 — Foundation

This first scaffold establishes the Pixora visual identity, responsive app shell, navigation, story tray, feed cards, profile preview, and account-switcher UI.

### Current status

- Frontend prototype: included
- Backend health endpoint: included
- Persistent accounts, Emnity SSO, follows, privacy enforcement, uploads, and notifications: not connected yet

The account switcher and sample posts are preview UI only. Do not treat them as real authentication or stored social data.

## Run locally

Requirements: Node.js 20+

```bash
npm install
npm start
```

Then open http://localhost:3000.

## Next integration steps

1. Inspect Emnity Social's existing authentication/session contract and agree on a secure shared-account mechanism.
2. Add a database schema for Pixora profiles, follows, privacy settings, and active sessions.
3. Enforce private-account visibility on the server for every post, story, and profile-content request.
4. Add media storage and processing before implementing Reels and Stories.
5. Add push notifications only after user permission and provider configuration are ready.

Never copy Emnity session secrets or database credentials into this repository. Use environment variables and a documented server-to-server authentication design.