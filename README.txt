SITE ATTENDANCE TRACKER v6 (PWA) - free hosting steps
1. Create a free GitHub account > New repository (public) > upload ALL files in this folder.
2. Repository Settings > Pages > Deploy from branch "main" / root. After ~1 min you get https://<you>.github.io/<repo>/
3. Admin opens that link. Foremen open the same link + ?foreman=1  (hides admin-only sections).
4. On the phone: open the link once online, then Install App / Add to Home Screen. After that it works offline.
5. Give foremen the roster: admin taps Backup, sends the .json, foreman taps Restore (merges, deletes nothing).
Optional live sync to Google Sheets: create a Sheet > Extensions > Apps Script > paste Code.gs > Deploy as Web app
(access: Anyone) > paste the URL in Settings on each device. Edits sync when online; deletions do not.
NOTE: all data stays in each phone's browser unless you use Sync - use Backup regularly.
