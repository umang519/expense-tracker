# Outlay for Android

The Play Store app is a small wrapper that opens the Outlay website full screen (a Trusted Web Activity). Changes to the website reach the app without a new release. A new release is needed only when something in `twa-manifest.json` or the app icon changes, or when Google raises its minimum Android version.

| File | What it is |
|---|---|
| `twa-manifest.json` | App ID, web address, colours, version |
| `build.mjs` | Builds the app |
| `store/` | Listing text and pictures |

## Never change or lose

- **The app ID, `io.github.umang519.outlay`.** It is permanent once uploaded.
- **The upload key and its password.** Keep a copy outside this computer. The key is git-ignored and must never be committed.

## Build

Needs Node, JDK 17 or later (`JAVA_HOME`) and the Android SDK with platform 36 (`ANDROID_HOME`).

```bash
cd android
npm install
npm run test-build   # output/outlay-test.apk, to install on a phone
npm run release      # output/outlay-release.aab, to upload; asks for the key password
```

The first build downloads Gradle and takes several minutes.

## First release

### 1. Web address
1. In Vercel, open the project's **Settings → Domains** and add the new name, for example `outlay-expenses.vercel.app`.
2. Put it in `host` in `twa-manifest.json`. Do this before the first release: changing it later signs everyone out.

### 2. Upload key
Run this in the `android` folder and choose a strong password:

```bash
keytool -genkeypair -v -keystore upload-key.keystore -alias outlay-upload -keyalg RSA -keysize 2048 -validity 10000
```

### 3. Play Console
1. Create a developer account at <https://play.google.com/console>. Google charges a one-time fee and checks your identity.
2. Create the app, then run `npm run release` and upload `output/outlay-release.aab` to a **closed testing** release. Accept Play App Signing.
3. Fill in the listing from [store/listing.md](store/listing.md) and the forms from the section below.

### 4. Connect the app to the website
Until this is done, the app shows a browser bar at the top.

1. In Play Console, find the **SHA-256 certificate fingerprint** of the **app signing key** (on the Play App Signing page).
2. In Vercel, set the environment variable `ANDROID_CERT_SHA256` to it and redeploy. To also cover builds you sign yourself, add your upload key's fingerprint after a comma (`keytool -list -v -keystore upload-key.keystore`).
3. Check that `https://<host>/.well-known/assetlinks.json` lists it, then reinstall the app from Play.

### 5. Testing and going public
A personal account created after 13 November 2023 needs at least [12 testers opted in for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465) before it can ask for production access.

## Later releases
Raise `appVersionCode` by 1 and update `appVersion`, then run `npm run release`. Play rejects a version code it has already seen.

## Answers for the Play Console forms

Read each question as Google words it before answering; these follow what the code does today.

**Privacy policy:** `https://<host>/privacy`
**Account deletion:** `https://<host>/delete-account`
**Ads:** none

**App access:** sign-in is needed. Create a separate account with some sample expenses for Google's reviewers and give them its email and password. Confirm its email first.

**Data safety**

| Data | Collected | Required | Why |
|---|---|---|---|
| Email address | Yes | Yes | Account, app features |
| Name | Yes | No | Personalisation |
| User IDs | Yes | Yes | Account |
| Other financial info (what the user types in) | Yes | Yes | App features |
| Photos (profile picture) | Yes | No | Personalisation |
| App interactions | Yes | Yes | Analytics |
| Crash logs and diagnostics | Yes | Yes | Analytics, fixing problems |
| Device or other IDs (reminder subscription) | Yes | No | App features |

- Encrypted in transit: yes. Users can ask for deletion: yes.
- Shared: no. MongoDB, Vercel, Google (Gmail), Cloudinary and Sentry only process it for the app.

**Financial features:** Outlay has no loans, payments, bank connection or advice. Choose "My app doesn't provide any financial features" unless one of Google's listed options fits.

**Target audience:** choose adults only (18 and over) unless you want Google's extra rules for younger users.
