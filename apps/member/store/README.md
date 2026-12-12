# Store apps

Each non-adult site gets its own iOS and Android app, built from this one Expo project.
Adult sites (SwingAndScore) stay web-only: explicit photos never go to the apps.

| Site | App name | Bundle ID / package | EAS profiles |
|---|---|---|---|
| AfterH | AfterH | com.whatbox.afterh | `afterh-test`, `afterh` |
| HFriends | HFriends | com.whatbox.hfriends | `hfriends-test`, `hfriends` |
| DateALittle | DateALittle | com.whatbox.datealittle | `datealittle-test`, `datealittle` |
| Player2Dating | Player2Dating | com.whatbox.player2dating | `player2dating-test`, `player2dating` |

- `store/apps.js` lists the apps. `app.config.js` turns `app.json` into one of them using `APP_SITE`.
- `<site>-test` makes a phone test build: an Android APK anyone can install from a link, and an
  iOS ad hoc build for registered iPhones (needs the Apple Developer account).
- `<site>` makes the store build (Android App Bundle, iOS for TestFlight and the App Store).
- Icons are drawn by `python3 store/make-icons.py`. A site with `store/<site>/mark.png` (the square
  "App icon" mark uploaded in Owner Admin > Site settings > Logo and icons) gets that mark on its icon
  background (AfterH: A + H in the circle on white). Others get the two-ring starter from their colors.
  App icons are fixed when the app is built: a new upload shows in the apps only after the next store build.
- `listings.md` has draft store text, age-rating answers, privacy labels and reviewer notes.

## One-time setup (WhatBox accounts)

1. Expo account owned by WhatBox LLC (expo.dev). In `apps/member`, run `npx eas-cli@latest login`,
   then `npx eas-cli@latest init` and put the project ID it prints in `app.json` under
   `expo.extra.eas.projectId`. One EAS project serves all three apps.
2. The prod API address is set in `eas.json` (test and store builds both use prod). A build without
   one stops, so a phone build can never fall back to the offline demo. On expo.dev, project >
   Environment variables, set `EXPO_PUBLIC_OAUTH_JSON` (the same value the website build uses) for
   the `preview` and `production` environments so Continue with Apple / Google appear in the apps.
3. Apple Developer Program (organization, WhatBox LLC): EAS creates the certificates and the
   App Store Connect app on the first iOS build. Push needs an APNs key; EAS offers to create it.
4. Google Play Console (organization): create each app once by hand, then upload the first build.
   Push needs a Firebase project and its FCM v1 key uploaded to EAS.

## Builds

```
cd apps/member
npx eas-cli@latest build --profile afterh-test --platform android   # APK to install from a link
npx eas-cli@latest build --profile afterh --platform ios --auto-submit   # to TestFlight
npx eas-cli@latest build --profile afterh --platform android   # then upload to Play internal testing
```

## Store rules this code already follows

- No purchase buttons in the apps (`billing.canPurchase` is web-only). Store billing comes later.
- Explicit photos are withheld by the API for iOS and Android (`photoVisibleTo` in packages/core/src/rules.ts).
- Block, report and Delete account are in the app.
- Sign in with Apple shows on iOS wherever Google sign-in does (both need `EXPO_PUBLIC_OAUTH_JSON`).
