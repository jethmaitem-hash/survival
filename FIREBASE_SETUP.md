# Turning on login, global rank and cloud save

The game has Google sign-in, guest play, a global leaderboard and cloud saves built in.
They switch on once the game is hosted on GitHub Pages and connected to your own free
Firebase project. Until then the game plays offline and hides these features.

It takes about 10 minutes. You need a Google account.

## 1. Host the game on GitHub Pages

1. Open the repository on GitHub: **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Set **Branch** to `claude/nice-dirac-0uzng5` and the folder to `/ (root)`, then **Save**.
4. After a minute or two the game is live at `https://jethmaitem-hash.github.io/survival/`.

GitHub Pages on a free account needs a **public** repository. If yours is private, make it
public (Settings → General → Danger Zone → Change visibility) or use a paid plan.

## 2. Create the Firebase project

1. Go to <https://console.firebase.google.com> and click **Create a project**
   (any name, e.g. `last-stand`). Google Analytics is not needed.
2. On the project's home page click the **Web** button (`</>`) to add a web app.
   Give it a nickname; leave "Firebase Hosting" unticked. Click **Register app**.
3. Firebase shows a `firebaseConfig = { ... }` block. Keep this page open for step 5.

## 3. Turn on sign-in

1. In the left menu: **Build → Authentication → Get started**.
2. **Sign-in method** tab: enable **Google** (pick your support email) and **Anonymous**
   (this is "Play as guest").
3. **Settings** tab → **Authorized domains** → **Add domain**: `jethmaitem-hash.github.io`.

## 4. Create the database and its rules

1. **Build → Firestore Database → Create database**. Pick the location closest to your
   players and start in **production mode**.
2. Open the **Rules** tab, replace everything with the contents of
   [`firestore.rules`](firestore.rules) from this repository, and click **Publish**.

The rules let everyone read the leaderboard, let each signed-in player change only their
own entry (with sane limits, and their best floor and power can only go up), and keep each
cloud save private to its player.

## 5. Connect the game

Open [`js/firebase-config.js`](js/firebase-config.js) and replace `null` with the values from
step 2, for example:

```js
const FIREBASE_CONFIG = {
  apiKey: 'AIza...',
  authDomain: 'last-stand-1234.firebaseapp.com',
  projectId: 'last-stand-1234',
  storageBucket: 'last-stand-1234.appspot.com',
  messagingSenderId: '1234567890',
  appId: '1:1234567890:web:abc123',
};
```

These values only identify your project and are meant to be public; the rules from
step 4 are what protect the data. Commit the file (or send the block to Claude to commit),
wait a minute for GitHub Pages, and reload the game. The title screen now shows
**Sign in with Google** and **Play as guest**.

## How it works in the game

- **Login:** Google sign-in, or guest play. A guest can later link a Google account from
  the 👤 Account button and keeps all progress.
- **Global rank:** the 🌍 Rank button in the lobby shows the top 50 by best floor or by
  power, and your own position. Your best hero is posted automatically after each run.
- **Cloud save:** all your heroes are saved to your account shortly after any change and
  at the end of each run. Signing in on another device loads them. If both the device and
  the cloud have new progress, the game asks which one to keep.

Scores come from the player's own browser, so a determined player could fake one; the
rules only keep values within sane limits. If needed, you can delete an entry in the
Firebase console (Firestore → `leaderboard`).
