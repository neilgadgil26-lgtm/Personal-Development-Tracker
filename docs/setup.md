# Setup (one-off steps, filled in during the build)

1. **Hosting** (done) – GitHub Pages from `main`, root folder:
   https://neilgadgil26-lgtm.github.io/Personal-Development-Tracker/ . Every push to `main`
   redeploys in about a minute. (`netlify.toml` is kept as an alternative if the repo goes private.)
2. **Google Cloud** (done) – project "Lock In" in the personal account, Docs and Drive APIs enabled,
   consent screen in Testing with the personal Gmail as a test user, scope `drive.file`, and a
   "Web application" client whose authorised JavaScript origins are `http://localhost:8000` and
   `https://neilgadgil26-lgtm.github.io` (origins have no path). The client ID is in `js/core/config.js` (it is public by design).
   In the app: Settings → Connect Google. Sign-in lasts about an hour; after that, tap the status in
   the top bar to reconnect (one tap, no password).
3. **iPhone** – open the Pages URL in Safari → Share → Add to Home Screen. Then open it from the
   home-screen icon and connect Google once there (the home-screen app has its own storage).
4. **iOS Shortcut "Lock In Timer"** – Shortcuts app → + → Add Action "Start Timer" → tap the
   duration → choose "Shortcut Input"; in the shortcut's details turn on "Receive input" (Text).
   Name it exactly `Lock In Timer`. The run screen's "Start iPhone timer" button calls it.
5. **Nightly questions** – Claude's Google connectors can't be split between accounts, so the
   nightly job doesn't use them. Instead:
   - Create a PRIVATE GitHub repo (e.g. `lockin-data`) with a README.
   - Create a fine-grained token: GitHub → Settings → Developer settings → Fine-grained tokens →
     only that repo → Repository permissions → Contents: Read and write. Paste the repo name and
     token into the app's Settings → Nightly questions (once; the other device gets it via sync).
   - Create a Claude Code routine at https://claude.ai/code/routines on that repo, daily 02:00,
     no connectors, with the prompt in `claude/daily-recall-task.md`.
6. **9am nudge** – iPhone Shortcuts → Automation → Time of Day 09:00 → Run Immediately →
   "Open URLs" with the app's `#/recall` link (or "Show Notification").
