# Setup (one-off steps, filled in during the build)

1. **GitHub Pages** – Settings → Pages → deploy from `main`, root folder.
   Note: Pages on a *private* repo needs a paid GitHub plan; otherwise the repo must be public
   (it holds no data or secrets, only code).
2. **Google Cloud** – create a project in the personal account, enable the Docs and Drive APIs,
   create an OAuth "Web application" client ID with the Pages URL as an authorised origin,
   and paste the client ID into `js/core/config.js`.
3. **iPhone** – open the Pages URL in Safari → Share → Add to Home Screen.
4. **iOS Shortcut "Lock In Timer"** – Receive text input → Start Timer for (input) minutes.
5. **Claude** – connect Google Docs and Google Calendar on the personal account, then create the
   scheduled task from `claude/daily-recall-task.md` (daily, 02:00 Europe/London).
