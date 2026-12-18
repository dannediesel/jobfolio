<p align="center"><img width="74" height="74" src="./jobfolio.svg" alt="Jobfolio logo"></p>
<h1 align="center">Jobfolio</h1>
<p align="center">One job at a time.</p>
<p align="center">A local job application tracker for Chrome and Edge. Built with React, TypeScript, Manifest V3 and IndexedDB.</p>

## Try it

Jobfolio is an early development build. The unpacked extension starts empty. The standalone preview uses fictional jobs and resets on reload.

With Node.js 24 and npm installed, run

```sh
npm ci
npm run check
```

Open `preview/Jobfolio.html` to try the onboarding, popup simulation and dashboard without installing anything.

To use the real extension, visit `chrome://extensions` or `edge://extensions`, enable developer mode and choose **Load unpacked**. Select the generated `dist` directory. Pin the Jobfolio icon.

## A day with Jobfolio

1. Open a job listing and click Jobfolio. A single clearly identified JobPosting can be saved immediately. On pages with incomplete data, review the draft first.
2. Open the dashboard with **Alt + Shift + J** or the extension options page. Add an unsolicited application with just an employer name.
3. Set a next step and a date. Today's tasks appear above the list. Use the stage menu or drag a card on the board. The calendar collects tasks and deadlines.
4. Switch between Swedish and English, or choose Midnight, Archipelago or Iris in settings. Export a JSON backup before removing the extension.

## Design

The introduction uses three layers of procedurally drawn contours. Scrolling moves the layers at different speeds. A skip action and reduced-motion mode keep the introduction optional. The daily workspace prioritizes tasks, with list and board views of the same records.

## Development

- [Architecture](src/README.md) explains the worker, popup and transactional storage.
- [Tests and release checks](tests/README.md) covers the automated suite and remaining manual browser checks.
- [Privacy](PRIVACY.md) describes data access, optional notifications and backups.
- Run `npm run build` after editing and reload the unpacked extension. Use synthetic data for issues and pull requests. Include a short reproduction, expected behavior, test results and a screenshot for UI changes.

## Known limits

No cloud sync, account or telemetry. A profile holds its own copy. Import requires an empty board and accepts backups up to 8 MB. Notifications depend on browser availability. A stable URL identifies duplicates, so different sites advertising the same vacancy can still produce separate cards. Only structured job listings are candidates for automatic capture. Browser store distribution is pending.

## License

MIT. Fonts, icons and bundled dependencies retain their respective [notices](NOTICES.txt).
