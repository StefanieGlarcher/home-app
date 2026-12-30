# What's at home

A web app that shows what you have in each room, so you don't buy things that are already in the basement.
People sign up with email and password, and share a home by invitation link. It works on phones, also without signal.

## Set up (free)

1. **Firebase:** at https://console.firebase.google.com create a project on the free Spark plan.
2. **Logins:** Authentication > Sign-in method > turn on Email/Password.
3. **Data:** create a Firestore Database in production mode, in a region near you. Under Rules, paste all of `firestore.rules` and publish.
4. **Connect:** Project settings > Your apps > Web. Copy the `firebaseConfig` values into `docs/config.js` as `window.FB = {...};`. These values are not secret; the rules protect the data.
5. **Web address:** in this repository, Settings > Pages > Deploy from a branch > `main`, folder `/docs`.

## Develop

`npm install`, then `npm test` runs the app and the security rules against local Firebase emulators (needs Java, and Playwright with Chromium).
After changing files in `docs`, phones show the new version the second time the app is opened.
