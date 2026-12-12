# Setup (one-off steps, filled in during the build)

1. **GitHub Pages** – Settings → Pages → deploy from `main`, root folder.
   Note: Pages on a *private* repo needs a paid GitHub plan; otherwise the repo must be public
   (it holds no data or secrets, only code).
2. **Google Cloud** (done) – project "Lock In" in the personal account, Docs and Drive APIs enabled,
   consent screen in Testing with the personal Gmail as a test user, scope `drive.file`, and a
   "Web application" client whose authorised JavaScript origins are `http://localhost:8000` plus the
   hosted URL once it exists (step 9). The client ID is in `js/core/config.js` (it is public by design).
   In the app: Settings → Connect Google. Sign-in lasts about an hour; after that, tap the status in
   the top bar to reconnect (one tap, no password).
3. **iPhone** – open the Pages URL in Safari → Share → Add to Home Screen.
4. **iOS Shortcut "Lock In Timer"** – Receive text input → Start Timer for (input) minutes.
5. **Claude** – connect Google Docs and Google Calendar on the personal account, then create the
   scheduled task from `claude/daily-recall-task.md` (daily, 02:00 Europe/London).
