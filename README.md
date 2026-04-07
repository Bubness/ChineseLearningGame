# ChineseLearningGame

This repository contains a browser-based Chinese learning game with PHP + SQLite backend and JavaScript gameplay.

## Run Locally

PowerShell:

```powershell
npm start
```

Open:

http://127.0.0.1:8000/app.html

If PHP is not found:

```powershell
$env:PHP_BIN="C:\xampp\php\php.exe"
npm start
```

## Testing Guides

Detailed browser and mobile testing instructions are documented in:

- TESTING_GUIDE.txt
- MOBILE_APP_SYNC_GUIDE.md

That guide includes:

- Desktop browser testing workflow
- Mobile testing on local Wi-Fi
- Verification checklist for touch controls and gameplay flow
- Troubleshooting for PHP path, network access, and firewall issues
- Notes about PWA/HTTPS behavior
