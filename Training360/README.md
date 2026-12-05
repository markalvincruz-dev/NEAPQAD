# Training 360 — complete source, version 7

Source commit: 0ac300dd843006ab20bbc1a8be8574b38ad5c8a5
Exported: 5 December 2026

## Contents
- dist/: complete browser application (HTML, CSS, JavaScript), NEAP logo, and five reference PDFs.
- tests/: model and assignment-summary checks.
- .openai/hosting.json: original ChatGPT Sites deployment configuration.

## Run locally
No build or dependency installation is required. From this folder, run:

    python -m http.server 8000 --directory dist

Open http://localhost:8000 in your browser.

## Publish on GitHub Pages
Copy the CONTENTS of dist/ into your GitHub repository's publishing folder (normally the repository root). index.html must be directly inside that folder. The tests and .openai folder are not needed for GitHub Pages.

## Task data
The application includes its initial seed records. Changes you made in the live dashboard are stored in that browser and are NOT included in this source export. Use Backup on the live dashboard, then Restore on the new copy to transfer those records. Each website address has separate browser storage. This version does not provide shared multiuser synchronization or automatic email sending; email drafts open in Outlook for review and sending.

## Checks
With Node.js installed, from this folder:

    node tests/model.cjs
    node tests/summary.cjs

The source is unchanged from version 7. This guide was added to the ZIP only. Git history and credentials are excluded.
