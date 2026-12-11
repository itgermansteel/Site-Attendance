SITE ATTENDANCE TRACKER v6 (PWA) - free hosting steps
1. Create a free GitHub account > New repository (public) > upload ALL files in this folder.
2. Repository Settings > Pages > Deploy from branch "main" / root. After ~1 min you get https://<you>.github.io/<repo>/
3. Admin uses index.html (the main link). Foremen use foreman.html: Settings > "Copy foreman link", send it. On iPhone: open the link in Safari > Share > Add to Home Screen > open the new icon > paste the same link once > pick your name.
4. On the phone: open the link once online, then Install App / Add to Home Screen. After that it works offline.
5. Worker/project lists now reach foremen automatically once Sheets sync is on (admin edits -> Roster tab -> foreman phones pull). Backup/Restore stays as a manual safety copy.
Optional live sync to Google Sheets: create a Sheet > Extensions > Apps Script > paste Code.gs > Deploy as Web app
(access: Anyone) > paste the URL in Settings on each device. Edits sync when online; deletions do not.
NOTE: all data stays in each phone's browser unless you use Sync - use Backup regularly.

MANAGER VIEW: put a private word in MANAGER_KEY at the top of Code.gs, deploy a New version, then in the admin app Settings > Copy manager link. Open manager.html?sync=...&key=... (read-only dashboard).

IMPORTANT FILE NAME: the Excel library must be named exactly xlsx.full.min.js (dots, not underscores) in your GitHub repository, or Excel import/export will not work.
After uploading new files: open each app once online; it loads the new version straight away (network first), and offline copies refresh in the background.
